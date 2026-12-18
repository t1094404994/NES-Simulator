#pragma once

#include "cpu.h"

#include <array>
#include <cstdint>

namespace nes {

class Apu {
public:
  static constexpr int sampleRate = 44100;
  static constexpr int samplesPerFrame = 735;

  Apu(CpuBus& bus, Cpu& cpu) : bus_(bus), cpu_(cpu) {}
  void reset();
  void write(std::uint8_t index, std::uint8_t value, int cpuCycle);
  std::uint8_t readStatus();
  void step(int cpuCycle);
  void finish();
  void setOutputEnabled(bool enabled) { outputEnabled_ = enabled; }
  void copyRegisters(std::uint8_t* destination) const;
  void replayRegisters(const std::uint8_t* source, bool frameIrq, int clock);
  const std::array<float, samplesPerFrame>& samples() const { return samples_; }

private:
  struct Pulse {
    std::array<std::uint8_t, 4> reg{};
    std::array<std::uint8_t, samplesPerFrame> samples{};
    bool enabled = false;
    bool envelopeRestart = false;
    bool sweepRestart = false;
    int envelopeDivider = 0;
    int envelopeValue = 0;
    int sweepDivider = 0;
    int period = 1;
    int length = 0;
    double cycle = 0;
    int index = 0;
    void reset();
    void write(int regIndex, std::uint8_t value);
    void envelope();
    void lengthClock();
    void sweep(int id);
    void play(int start, int end);
  };
  struct Triangle {
    std::array<std::uint8_t, 4> reg{};
    std::array<std::uint8_t, samplesPerFrame> samples{};
    bool enabled = false;
    bool linearRestart = false;
    int linear = 0;
    int length = 0;
    int period = 1;
    double cycle = 0;
    int index = 0;
    int lastOutput = 0;
    void reset();
    void write(int regIndex, std::uint8_t value);
    void linearClock();
    void lengthClock();
    void play(int start, int end);
  };
  struct Noise {
    std::array<std::uint8_t, 4> reg{};
    std::array<std::uint8_t, samplesPerFrame> samples{};
    bool enabled = false;
    bool envelopeRestart = false;
    int envelopeDivider = 0;
    int envelopeValue = 0;
    int length = 0;
    int lfsr = 1;
    int output = 0;
    double cycle = 0;
    void reset();
    void write(int regIndex, std::uint8_t value);
    void envelope();
    void lengthClock();
    void play(int start, int end);
  };
  struct Dpcm {
    std::array<std::uint8_t, 4> reg{};
    std::array<std::uint8_t, samplesPerFrame> samples{};
    bool enabled = false;
    std::uint16_t address = 0;
    std::uint8_t byte = 0;
    int bytesRemaining = 0;
    int bitsRemaining = 0;
    int output = 0;
    double cycle = 0;
    void reset();
    void write(int regIndex, std::uint8_t value);
    void restart();
    void play(int start, int end, CpuBus& bus, Cpu& cpu);
  };

  void envelopeLinearClock();
  void lengthSweepClock();
  void genWave(int cycle);
  void setAudio(int start, int end);
  void mix();

  CpuBus& bus_;
  Cpu& cpu_;
  Pulse pulse0_, pulse1_;
  Triangle triangle_;
  Noise noise_;
  Dpcm dpcm_;
  std::array<float, samplesPerFrame> samples_{};
  std::array<std::uint8_t, 24> registerFile_{};
  std::uint8_t statusReg_ = 0;
  std::uint8_t frameCounter_ = 0;
  bool frameInterrupt_ = false;
  int clockCount_ = 0;
  int lastCycle_ = 0;
  bool outputEnabled_ = true;
};

} // namespace nes
