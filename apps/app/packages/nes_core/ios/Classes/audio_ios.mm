#include "audio_out.h"

#import <AVFoundation/AVFoundation.h>

#include <cstring>
#include <mutex>
#include <vector>

namespace {

constexpr int kSampleRate = 44100;
constexpr size_t kCapacity = kSampleRate;

class SampleRing {
 public:
  explicit SampleRing(size_t capacity) : data_(capacity) {}

  size_t write(const float* src, size_t count) {
    size_t wrote = 0;
    while (wrote < count && size_ < data_.size()) {
      data_[tail_] = src[wrote++];
      tail_ = (tail_ + 1) % data_.size();
      size_++;
    }
    return wrote;
  }

  size_t read(float* dst, size_t count) {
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
  std::vector<float> data_;
  size_t head_ = 0;
  size_t tail_ = 0;
  size_t size_ = 0;
};

std::mutex g_mutex;
SampleRing g_ring(kCapacity);
bool g_paused = false;
AVAudioEngine* g_engine = nil;
AVAudioSourceNode* g_source = nil;

OSStatus renderAudio(BOOL* isSilence, const AudioTimeStamp*, AVAudioFrameCount frameCount,
                     AudioBufferList* outputData) {
  float* destination = static_cast<float*>(outputData->mBuffers[0].mData);
  memset(destination, 0, sizeof(float) * frameCount);
  std::lock_guard<std::mutex> lock(g_mutex);
  if (g_paused || g_ring.size() == 0) {
    *isSilence = YES;
    return noErr;
  }
  const size_t got = g_ring.read(destination, frameCount);
  if (got < frameCount) {
    memset(destination + got, 0, sizeof(float) * (frameCount - got));
  }
  *isSilence = NO;
  return noErr;
}

}  // namespace

extern "C" {

void nes_audio_start(void) {
  std::lock_guard<std::mutex> lock(g_mutex);
  if (g_engine != nil) return;
  NSError* error = nil;
  AVAudioSession* session = [AVAudioSession sharedInstance];
  [session setCategory:AVAudioSessionCategoryPlayback error:&error];
  [session setActive:YES error:&error];
  AVAudioFormat* format = [[AVAudioFormat alloc] initWithCommonFormat:AVAudioPCMFormatFloat32
                                                            sampleRate:kSampleRate
                                                              channels:1
                                                           interleaved:NO];
  AVAudioSourceNode* source =
      [[AVAudioSourceNode alloc] initWithFormat:format
                                    renderBlock:^OSStatus(BOOL* isSilence, const AudioTimeStamp* timestamp,
                                                          AVAudioFrameCount frameCount,
                                                          AudioBufferList* outputData) {
        return renderAudio(isSilence, timestamp, frameCount, outputData);
      }];
  AVAudioEngine* engine = [[AVAudioEngine alloc] init];
  [engine attachNode:source];
  [engine connect:source to:engine.mainMixerNode format:format];
  [engine prepare];
  if (![engine startAndReturnError:&error]) {
    NSLog(@"nes_audio start failed: %@", error);
    return;
  }
  g_source = source;
  g_engine = engine;
  g_paused = false;
}

void nes_audio_stop(void) {
  std::lock_guard<std::mutex> lock(g_mutex);
  if (g_engine != nil) {
    [g_engine stop];
    g_engine = nil;
    g_source = nil;
  }
  g_ring.clear();
  g_paused = false;
}

void nes_audio_set_paused(int32_t paused) {
  std::lock_guard<std::mutex> lock(g_mutex);
  g_paused = paused != 0;
  if (g_paused) g_ring.clear();
  if (g_engine == nil) return;
  if (g_paused) {
    [g_engine pause];
  } else {
    NSError* error = nil;
    [g_engine startAndReturnError:&error];
  }
}

int32_t nes_audio_write(const float* samples, int32_t count) {
  if (samples == nullptr || count <= 0) return 0;
  std::lock_guard<std::mutex> lock(g_mutex);
  if (g_engine == nil || g_paused) return 0;
  return static_cast<int32_t>(g_ring.write(samples, static_cast<size_t>(count)));
}

int32_t nes_audio_queued(void) {
  std::lock_guard<std::mutex> lock(g_mutex);
  return static_cast<int32_t>(g_ring.size());
}

}
