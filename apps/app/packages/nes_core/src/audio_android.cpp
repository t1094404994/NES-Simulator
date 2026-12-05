#include "audio_out.h"

#include <android/log.h>
#include <jni.h>

#include <condition_variable>
#include <cstdint>
#include <cstring>
#include <mutex>
#include <thread>
#include <vector>

namespace {

constexpr int kSampleRate = 44100;
constexpr int kCapacity = kSampleRate;
constexpr char kLogTag[] = "nes_audio";

class SampleRing {
 public:
  explicit SampleRing(size_t capacity) : data_(capacity) {}

  size_t write(const int16_t* src, size_t count) {
    size_t wrote = 0;
    while (wrote < count && size_ < data_.size()) {
      data_[tail_] = src[wrote++];
      tail_ = (tail_ + 1) % data_.size();
      size_++;
    }
    return wrote;
  }

  size_t read(int16_t* dst, size_t count) {
    size_t got = 0;
    while (got < count && size_ > 0) {
      dst[got++] = data_[head_];
      head_ = (head_ + 1) % data_.size();
      size_--;
    }
    return got;
  }

  size_t size() const { return size_; }
  void clear() { head_ = tail_ = size_ = 0; }

 private:
  std::vector<int16_t> data_;
  size_t head_ = 0;
  size_t tail_ = 0;
  size_t size_ = 0;
};

struct Player {
  JavaVM* vm = nullptr;
  jobject track = nullptr;
  jmethodID write = nullptr;
  jmethodID pause = nullptr;
  jmethodID play = nullptr;
  jmethodID stop_method = nullptr;
  jmethodID release = nullptr;
  std::thread thread;
  std::mutex mutex;
  std::condition_variable cv;
  SampleRing ring{kCapacity};
  bool stop = false;
  bool paused = false;
};

Player* g_player = nullptr;

int16_t clampSample(float sample) {
  if (sample > 1.f) sample = 1.f;
  if (sample < -1.f) sample = -1.f;
  return static_cast<int16_t>(sample * 32767.f);
}

JNIEnv* attach(JavaVM* vm, bool* did_attach) {
  *did_attach = false;
  JNIEnv* env = nullptr;
  const jint state = vm->GetEnv(reinterpret_cast<void**>(&env), JNI_VERSION_1_6);
  if (state == JNI_OK) return env;
  if (vm->AttachCurrentThread(&env, nullptr) != JNI_OK) return nullptr;
  *did_attach = true;
  return env;
}

void logFailure(const char* message) {
  __android_log_print(ANDROID_LOG_ERROR, kLogTag, "%s", message);
}

jobject newAudioTrack(JNIEnv* env) {
  jclass attributes_class = env->FindClass("android/media/AudioAttributes$Builder");
  jclass format_class = env->FindClass("android/media/AudioFormat$Builder");
  jclass track_class = env->FindClass("android/media/AudioTrack");
  if (attributes_class == nullptr || format_class == nullptr || track_class == nullptr) {
    env->ExceptionClear();
    return nullptr;
  }

  jobject attributes_builder = env->NewObject(
      attributes_class, env->GetMethodID(attributes_class, "<init>", "()V"));
  env->CallObjectMethod(
      attributes_builder,
      env->GetMethodID(attributes_class, "setUsage", "(I)Landroid/media/AudioAttributes$Builder;"),
      14);
  env->CallObjectMethod(
      attributes_builder,
      env->GetMethodID(attributes_class, "setContentType",
                       "(I)Landroid/media/AudioAttributes$Builder;"),
      2);
  jobject attributes = env->CallObjectMethod(
      attributes_builder, env->GetMethodID(attributes_class, "build", "()Landroid/media/AudioAttributes;"));

  jobject format_builder =
      env->NewObject(format_class, env->GetMethodID(format_class, "<init>", "()V"));
  env->CallObjectMethod(
      format_builder,
      env->GetMethodID(format_class, "setSampleRate", "(I)Landroid/media/AudioFormat$Builder;"),
      kSampleRate);
  env->CallObjectMethod(
      format_builder,
      env->GetMethodID(format_class, "setEncoding", "(I)Landroid/media/AudioFormat$Builder;"), 2);
  env->CallObjectMethod(
      format_builder,
      env->GetMethodID(format_class, "setChannelMask", "(I)Landroid/media/AudioFormat$Builder;"),
      4);
  jobject format = env->CallObjectMethod(
      format_builder, env->GetMethodID(format_class, "build", "()Landroid/media/AudioFormat;"));

  const jint min_buffer = env->CallStaticIntMethod(
      track_class,
      env->GetStaticMethodID(track_class, "getMinBufferSize", "(III)I"),
      kSampleRate, 4, 2);
  jint buffer_size = min_buffer > 0 ? min_buffer : 735 * 2 * 4;

  jobject track = env->NewObject(
      track_class,
      env->GetMethodID(track_class, "<init>",
                       "(Landroid/media/AudioAttributes;Landroid/media/AudioFormat;III)V"),
      attributes, format, buffer_size, 1, 0);
  if (env->ExceptionCheck() || track == nullptr) {
    env->ExceptionClear();
    return nullptr;
  }
  env->CallVoidMethod(track, env->GetMethodID(track_class, "play", "()V"));
  if (env->ExceptionCheck()) {
    env->ExceptionClear();
    return nullptr;
  }
  return track;
}

void audioThread(Player* player) {
  bool attached = false;
  JNIEnv* env = attach(player->vm, &attached);
  if (env == nullptr) return;
  std::vector<int16_t> chunk(735);
  std::vector<jbyte> bytes(735 * 2);
  while (true) {
    size_t count = 0;
    {
      std::unique_lock<std::mutex> lock(player->mutex);
      player->cv.wait(lock, [&] { return player->stop || (!player->paused && player->ring.size() > 0); });
      if (player->stop) break;
      count = player->ring.read(chunk.data(), chunk.size());
    }
    if (count == 0 || player->write == nullptr || player->track == nullptr) continue;
    for (size_t i = 0; i < count; ++i) {
      const uint16_t sample = static_cast<uint16_t>(chunk[i]);
      bytes[i * 2] = static_cast<jbyte>(sample & 0xff);
      bytes[i * 2 + 1] = static_cast<jbyte>((sample >> 8) & 0xff);
    }
    jbyteArray array = env->NewByteArray(static_cast<jsize>(count * 2));
    env->SetByteArrayRegion(array, 0, static_cast<jsize>(count * 2), bytes.data());
    env->CallIntMethod(player->track, player->write, array, 0, static_cast<jint>(count * 2));
    if (env->ExceptionCheck()) env->ExceptionClear();
    env->DeleteLocalRef(array);
  }
  if (attached) player->vm->DetachCurrentThread();
}

}  // namespace

extern "C" {

void nes_audio_start(void) {
  if (g_player != nullptr) return;
  JavaVM* vms[1];
  jsize count = 0;
  if (JNI_GetCreatedJavaVMs(vms, 1, &count) != JNI_OK || count < 1) {
    logFailure("JavaVM is not available");
    return;
  }
  bool attached = false;
  JNIEnv* env = attach(vms[0], &attached);
  if (env == nullptr) {
    logFailure("failed to attach JNI");
    return;
  }
  jobject local = newAudioTrack(env);
  if (local == nullptr) {
    logFailure("AudioTrack creation failed");
    if (attached) vms[0]->DetachCurrentThread();
    return;
  }
  auto* player = new Player();
  player->vm = vms[0];
  player->track = env->NewGlobalRef(local);
  jclass track_class = env->GetObjectClass(local);
  player->write = env->GetMethodID(track_class, "write", "([BII)I");
  player->pause = env->GetMethodID(track_class, "pause", "()V");
  player->play = env->GetMethodID(track_class, "play", "()V");
  player->stop_method = env->GetMethodID(track_class, "stop", "()V");
  player->release = env->GetMethodID(track_class, "release", "()V");
  env->DeleteLocalRef(local);
  g_player = player;
  player->thread = std::thread(audioThread, player);
  if (attached) vms[0]->DetachCurrentThread();
}

void nes_audio_stop(void) {
  Player* player = g_player;
  if (player == nullptr) return;
  {
    std::lock_guard<std::mutex> lock(player->mutex);
    player->stop = true;
  }
  player->cv.notify_all();
  if (player->thread.joinable()) player->thread.join();
  bool attached = false;
  JNIEnv* env = attach(player->vm, &attached);
  if (env != nullptr && player->track != nullptr) {
    if (player->stop_method != nullptr) env->CallVoidMethod(player->track, player->stop_method);
    if (env->ExceptionCheck()) env->ExceptionClear();
    if (player->release != nullptr) env->CallVoidMethod(player->track, player->release);
    if (env->ExceptionCheck()) env->ExceptionClear();
    env->DeleteGlobalRef(player->track);
  }
  if (attached && player->vm != nullptr) player->vm->DetachCurrentThread();
  delete player;
  g_player = nullptr;
}

void nes_audio_set_paused(int32_t paused) {
  Player* player = g_player;
  if (player == nullptr) return;
  {
    std::lock_guard<std::mutex> lock(player->mutex);
    player->paused = paused != 0;
    if (player->paused) player->ring.clear();
  }
  player->cv.notify_all();
  bool attached = false;
  JNIEnv* env = attach(player->vm, &attached);
  if (env != nullptr && player->track != nullptr) {
    env->CallVoidMethod(player->track, paused ? player->pause : player->play);
    if (env->ExceptionCheck()) env->ExceptionClear();
  }
  if (attached) player->vm->DetachCurrentThread();
}

int32_t nes_audio_write(const float* samples, int32_t count) {
  Player* player = g_player;
  if (player == nullptr || samples == nullptr || count <= 0) return 0;
  std::vector<int16_t> converted(static_cast<size_t>(count));
  for (int32_t i = 0; i < count; ++i) converted[static_cast<size_t>(i)] = clampSample(samples[i]);
  std::lock_guard<std::mutex> lock(player->mutex);
  if (player->paused || player->stop) return 0;
  const size_t wrote = player->ring.write(converted.data(), converted.size());
  player->cv.notify_one();
  return static_cast<int32_t>(wrote);
}

int32_t nes_audio_queued(void) {
  Player* player = g_player;
  if (player == nullptr) return 0;
  std::lock_guard<std::mutex> lock(player->mutex);
  return static_cast<int32_t>(player->ring.size());
}

}
