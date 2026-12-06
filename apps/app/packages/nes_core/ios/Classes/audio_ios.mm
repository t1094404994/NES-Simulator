#include "audio_out.h"

#import <AVFoundation/AVFoundation.h>

#include <atomic>
#include <cstddef>
#include <cstring>

namespace {

constexpr int kInputRate = 44100;
constexpr size_t kCapacity = 1u << 16;

class SampleRing {
 public:
  SampleRing() {
    static_assert((kCapacity & (kCapacity - 1)) == 0, "capacity must be a power of two");
  }

  size_t write(const float* src, size_t count) {
    const size_t tail = tail_.load(std::memory_order_relaxed);
    const size_t head = head_.load(std::memory_order_acquire);
    const size_t available = kCapacity - (tail - head);
    if (count > available) count = available;
    for (size_t i = 0; i < count; ++i) {
      data_[(tail + i) & (kCapacity - 1)] = src[i];
    }
    tail_.store(tail + count, std::memory_order_release);
    return count;
  }

  bool readOne(float* dst) {
    const size_t head = head_.load(std::memory_order_relaxed);
    const size_t tail = tail_.load(std::memory_order_acquire);
    if (head == tail) return false;
    *dst = data_[head & (kCapacity - 1)];
    head_.store(head + 1, std::memory_order_release);
    return true;
  }

  size_t size() const {
    const size_t head = head_.load(std::memory_order_acquire);
    const size_t tail = tail_.load(std::memory_order_acquire);
    return tail - head;
  }

  void clear() {
    const size_t tail = tail_.load(std::memory_order_relaxed);
    head_.store(tail, std::memory_order_release);
  }

 private:
  float data_[kCapacity]{};
  std::atomic<size_t> head_{0};
  std::atomic<size_t> tail_{0};
};

float clampSample(float sample) {
  if (sample > 1.f) return 1.f;
  if (sample < -1.f) return -1.f;
  return sample;
}

class Resampler {
 public:
  void setStep(double inputRate, double outputRate) {
    step_ = outputRate > 0 ? inputRate / outputRate : 1.0;
  }

  void reset() {
    frac_ = 0;
    prev_ = 0;
    next_ = 0;
    primed_ = false;
  }

  float next(SampleRing& ring) {
    if (!primed_) {
      float first = 0;
      float second = 0;
      if (!ring.readOne(&first)) return 0;
      if (!ring.readOne(&second)) second = first;
      prev_ = first;
      next_ = second;
      frac_ = 0;
      primed_ = true;
    }
    const float sample = clampSample(prev_ + (next_ - prev_) * static_cast<float>(frac_));
    frac_ += step_;
    while (frac_ >= 1.0) {
      frac_ -= 1.0;
      prev_ = next_;
      float incoming = 0;
      if (!ring.readOne(&incoming)) {
        reset();
        break;
      }
      next_ = incoming;
    }
    return sample;
  }

 private:
  double step_ = 1;
  double frac_ = 0;
  float prev_ = 0;
  float next_ = 0;
  bool primed_ = false;
};

SampleRing g_ring;
Resampler g_resampler;
std::atomic<bool> g_paused{false};
AVAudioEngine* g_engine = nil;
AVAudioSourceNode* g_source = nil;

void silence(AudioBufferList* outputData, AVAudioFrameCount frameCount) {
  const UInt32 buffers = outputData->mNumberBuffers;
  for (UInt32 i = 0; i < buffers; ++i) {
    float* destination = static_cast<float*>(outputData->mBuffers[i].mData);
    if (destination == nullptr) continue;
    const size_t frames = outputData->mBuffers[i].mDataByteSize / sizeof(float);
    const size_t count = frames < frameCount ? frames : frameCount;
    memset(destination, 0, sizeof(float) * count);
  }
}

OSStatus renderAudio(BOOL* isSilence, const AudioTimeStamp*, AVAudioFrameCount frameCount,
                     AudioBufferList* outputData) {
  if (g_paused.load(std::memory_order_acquire) || outputData->mNumberBuffers == 0) {
    silence(outputData, frameCount);
    if (isSilence != nullptr) *isSilence = YES;
    return noErr;
  }

  float* first = nullptr;
  size_t firstCount = 0;
  const UInt32 buffers = outputData->mNumberBuffers;
  for (UInt32 i = 0; i < buffers; ++i) {
    float* destination = static_cast<float*>(outputData->mBuffers[i].mData);
    if (destination == nullptr) continue;
    const size_t frames = outputData->mBuffers[i].mDataByteSize / sizeof(float);
    const size_t count = frames < frameCount ? frames : frameCount;
    if (first == nullptr) {
      for (size_t frame = 0; frame < count; ++frame) {
        destination[frame] = g_resampler.next(g_ring);
      }
      first = destination;
      firstCount = count;
    } else {
      const size_t copyCount = count < firstCount ? count : firstCount;
      memcpy(destination, first, sizeof(float) * copyCount);
      if (count > copyCount) {
        memset(destination + copyCount, 0, sizeof(float) * (count - copyCount));
      }
    }
  }
  if (isSilence != nullptr) *isSilence = NO;
  return noErr;
}

}  // namespace

extern "C" {

void nes_audio_start(void) {
  if (g_engine != nil) return;
  NSError* error = nil;
  AVAudioSession* session = [AVAudioSession sharedInstance];
  [session setCategory:AVAudioSessionCategoryPlayback error:&error];
  [session setPreferredSampleRate:kInputRate error:&error];
  [session setActive:YES error:&error];

  AVAudioEngine* engine = [[AVAudioEngine alloc] init];
  AVAudioFormat* hardware = [engine.outputNode outputFormatForBus:0];
  double outputRate = hardware.sampleRate;
  AVAudioChannelCount channels = hardware.channelCount;
  if (outputRate <= 0) outputRate = session.sampleRate;
  if (outputRate <= 0) outputRate = kInputRate;
  if (channels == 0) channels = 2;

  AVAudioFormat* format = [[AVAudioFormat alloc] initStandardFormatWithSampleRate:outputRate
                                                                          channels:channels];
  if (format == nil) {
    NSLog(@"nes_audio unsupported format %.0f Hz", outputRate);
    return;
  }
  g_ring.clear();
  g_resampler.setStep(kInputRate, outputRate);
  g_resampler.reset();
  g_paused.store(false, std::memory_order_release);

  AVAudioSourceNode* source =
      [[AVAudioSourceNode alloc] initWithFormat:format
                                    renderBlock:^OSStatus(BOOL* isSilence, const AudioTimeStamp* timestamp,
                                                          AVAudioFrameCount frameCount,
                                                          AudioBufferList* outputData) {
        return renderAudio(isSilence, timestamp, frameCount, outputData);
      }];
  [engine attachNode:source];
  [engine connect:source to:engine.mainMixerNode format:format];
  [engine connect:engine.mainMixerNode to:engine.outputNode format:nil];
  [engine prepare];
  if (![engine startAndReturnError:&error]) {
    NSLog(@"nes_audio start failed: %@", error);
    return;
  }
  g_source = source;
  g_engine = engine;
}

void nes_audio_stop(void) {
  if (g_engine != nil) {
    [g_engine stop];
    g_engine = nil;
    g_source = nil;
  }
  g_paused.store(false, std::memory_order_release);
  g_ring.clear();
  g_resampler.reset();
}

void nes_audio_set_paused(int32_t paused) {
  if (paused) {
    g_paused.store(true, std::memory_order_release);
    if (g_engine != nil) [g_engine pause];
    g_ring.clear();
    g_resampler.reset();
    return;
  }
  g_ring.clear();
  g_resampler.reset();
  g_paused.store(false, std::memory_order_release);
  if (g_engine == nil) return;
  NSError* error = nil;
  [g_engine startAndReturnError:&error];
}

int32_t nes_audio_write(const float* samples, int32_t count) {
  if (samples == nullptr || count <= 0) return 0;
  if (g_engine == nil || g_paused.load(std::memory_order_relaxed)) return 0;
  return static_cast<int32_t>(g_ring.write(samples, static_cast<size_t>(count)));
}

int32_t nes_audio_queued(void) {
  const size_t queued = g_ring.size();
  return queued > static_cast<size_t>(INT32_MAX) ? INT32_MAX : static_cast<int32_t>(queued);
}

}
