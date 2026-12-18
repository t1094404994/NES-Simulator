#include "apu.h"

#include <algorithm>
#include <cmath>
#include <stdexcept>

namespace nes {
namespace {

constexpr std::array<int, 32> lengths{{
  0x0a,0xfe,0x14,0x02,0x28,0x04,0x50,0x06,0xa0,0x08,0x3c,0x0a,0x0e,0x0c,0x1a,0x0e,
  0x0c,0x10,0x18,0x10,0x30,0x14,0x60,0x16,0xc0,0x18,0x48,0x1a,0x10,0x1c,0x20,0x1e
}};
constexpr bool duties[4][8] = {
  {false,true,false,false,false,false,false,false},
  {false,true,true,false,false,false,false,false},
  {false,true,true,true,true,false,false,false},
  {true,false,false,true,true,true,true,true}
};
constexpr std::array<int, 32> triangleWave{{
  0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,15,14,13,12,11,10,9,8,7,6,5,4,3,2,1,0
}};
constexpr std::array<int, 16> noisePeriods{{4,8,16,32,64,96,128,160,202,254,380,508,762,1016,2034,4068}};
constexpr std::array<int, 16> dpcmPeriods{{428,380,340,320,286,254,226,214,190,160,142,128,106,84,72,54}};
constexpr double cyclesPerSample = 1789773.0 / 44100.0;
const auto pulseMix = [] {
  std::array<double, 31> table{};
  for (int pulse = 1; pulse < static_cast<int>(table.size()); ++pulse) {
    table[pulse] = 95.88 / ((8128.0 / pulse) + 100);
  }
  return table;
}();
const auto tndMix = [] {
  std::array<double, 16 * 16 * 128> table{};
  for (int triangle = 0; triangle < 16; ++triangle) {
    for (int noise = 0; noise < 16; ++noise) {
      for (int dpcm = 0; dpcm < 128; ++dpcm) {
        const double tnd = triangle / 8227.0 + noise / 12241.0 + dpcm / 22638.0;
        table[(triangle * 16 + noise) * 128 + dpcm] =
            tnd > 0 ? 159.79 / ((1 / tnd) + 100) : 0;
      }
    }
  }
  return table;
}();

void envelopeClock(bool& restart, int& divider, int& value, std::uint8_t reg) {
  const int volume = reg & 15;
  if (restart) {
    restart = false;
    divider = volume;
    value = 15;
  } else if (divider == 0) {
    divider = volume;
    if (value == 0) {
      if (reg & 0x20) value = 15;
    } else {
      --value;
    }
  } else {
    --divider;
  }
}

} // namespace

void Apu::Pulse::reset() {
  reg.fill(0);
  samples.fill(0);
  envelopeRestart = sweepRestart = false;
  envelopeDivider = envelopeValue = sweepDivider = length = index = 0;
  period = 1;
  cycle = 0;
}

void Apu::Pulse::write(int regIndex, std::uint8_t value) {
  reg[regIndex] = value;
  if (regIndex == 1) sweepRestart = true;
  if (regIndex == 2 || regIndex == 3) period = reg[2] | ((reg[3] & 7) << 8);
  if (regIndex == 3) {
    envelopeRestart = true;
    if (enabled) length = lengths[value >> 3];
    cycle = 0;
    index = 0;
  }
}
void Apu::Pulse::envelope() { envelopeClock(envelopeRestart, envelopeDivider, envelopeValue, reg[0]); }
void Apu::Pulse::lengthClock() { if (!(reg[0] & 0x20) && length > 0) --length; }
void Apu::Pulse::sweep(int id) {
  const int shift = reg[1] & 7;
  if (sweepDivider == 0 && (reg[1] & 0x80) && shift > 0 && period >= 8 && period <= 0x7ff) {
    const int delta = period >> shift;
    if (reg[1] & 8) period -= delta + (id == 1 ? 1 : 0);
    else period += delta;
  }
  if (sweepRestart || sweepDivider == 0) {
    sweepRestart = false;
    sweepDivider = (reg[1] >> 4) & 7;
  } else {
    --sweepDivider;
  }
}
void Apu::Pulse::play(int start, int end) {
  for (int i = start; i < end; ++i) {
    if (!enabled || length == 0) {
      samples[i] = 0;
      cycle = 0;
      index = 0;
      continue;
    }
    const bool mute = period <= 7 || period >= 0x800;
    const int timer = period + 1;
    cycle += cyclesPerSample * 0.5;
    const int count = static_cast<int>(std::floor(cycle / timer));
    cycle -= count * timer;
    index = (index + count) % 8;
    const int volume = mute ? 0 : ((reg[0] & 0x10) ? (reg[0] & 15) : envelopeValue);
    samples[i] = duties[reg[0] >> 6][index] ? static_cast<std::uint8_t>(volume & 15) : 0;
  }
}

void Apu::Triangle::reset() {
  reg.fill(0);
  linearRestart = false;
  linear = length = index = lastOutput = 0;
  period = 1;
  cycle = 0;
}
void Apu::Triangle::write(int regIndex, std::uint8_t value) {
  if (regIndex == 1) return;
  reg[regIndex] = value;
  if (regIndex == 2 || regIndex == 3) period = reg[2] | ((reg[3] & 7) << 8);
  if (regIndex == 3) {
    linearRestart = true;
    if (enabled) length = lengths[value >> 3];
  }
}
void Apu::Triangle::linearClock() {
  if (linearRestart) linear = reg[0] & 0x7f;
  else if (linear > 0) --linear;
  if (!(reg[0] & 0x80)) linearRestart = false;
}
void Apu::Triangle::lengthClock() { if (!(reg[0] & 0x80) && length > 0) --length; }
void Apu::Triangle::play(int start, int end) {
  const int timer = period + 1;
  for (int i = start; i < end; ++i) {
    if (!enabled || length == 0 || linear == 0) {
      samples[i] = static_cast<std::uint8_t>(lastOutput);
      continue;
    }
    cycle += cyclesPerSample;
    const int count = static_cast<int>(std::floor(cycle / timer));
    cycle -= count * timer;
    index = (index + count) % 32;
    lastOutput = triangleWave[index];
    samples[i] = static_cast<std::uint8_t>(lastOutput);
  }
}

void Apu::Noise::reset() {
  samples.fill(0);
  envelopeRestart = false;
  envelopeDivider = envelopeValue = length = output = 0;
  lfsr = 1;
  cycle = 0;
}
void Apu::Noise::write(int regIndex, std::uint8_t value) {
  if (regIndex == 1) return;
  reg[regIndex] = value;
  if (regIndex == 3) {
    envelopeRestart = true;
    if (enabled) length = lengths[value >> 3];
  }
}
void Apu::Noise::envelope() { envelopeClock(envelopeRestart, envelopeDivider, envelopeValue, reg[0]); }
void Apu::Noise::lengthClock() { if (!(reg[0] & 0x20) && length > 0) --length; }
void Apu::Noise::play(int start, int end) {
  const int period = noisePeriods[reg[2] & 15];
  for (int i = start; i < end; ++i) {
    if (!enabled || length == 0) {
      samples[i] = 0;
      cycle = 0;
      continue;
    }
    cycle += cyclesPerSample;
    const int count = static_cast<int>(std::floor(cycle / period));
    cycle -= count * period;
    for (int step = 0; step < count; ++step) {
      const int bit = lfsr & 1;
      const int feedback = bit ^ ((lfsr >> ((reg[2] & 0x80) ? 6 : 1)) & 1);
      lfsr = (lfsr >> 1) | (feedback << 14);
      const int volume = (reg[0] & 0x10) ? (reg[0] & 15) : envelopeValue;
      output = bit ? 0 : volume;
    }
    samples[i] = static_cast<std::uint8_t>(output);
  }
}

void Apu::Dpcm::reset() {
  samples.fill(0);
  address = 0;
  byte = 0;
  bytesRemaining = bitsRemaining = output = 0;
  cycle = 0;
}
void Apu::Dpcm::write(int regIndex, std::uint8_t value) {
  reg[regIndex] = value;
  if (regIndex == 1) output = value & 0x7f;
  if (regIndex == 2) address = static_cast<std::uint16_t>(0xc000 | (value << 6));
  if (regIndex == 3) bytesRemaining = (value << 4) | 1;
}
void Apu::Dpcm::restart() {
  address = static_cast<std::uint16_t>(0xc000 | (reg[2] << 6));
  bytesRemaining = (reg[3] << 4) | 1;
}
void Apu::Dpcm::play(int start, int end, CpuBus& bus, Cpu& cpu) {
  const int period = dpcmPeriods[reg[0] & 15];
  for (int i = start; i < end; ++i) {
    if (bytesRemaining || bitsRemaining) {
      cycle += cyclesPerSample;
      while (cycle >= period) {
        cycle -= period;
        if (bytesRemaining && !bitsRemaining) {
          byte = bus.read(address);
          address = address == 0xffff ? 0x8000 : static_cast<std::uint16_t>(address + 1);
          --bytesRemaining;
          bitsRemaining = 8;
        }
        if (bitsRemaining) {
          if (byte & 1) { if (output <= 125) output += 2; }
          else if (output >= 2) output -= 2;
          --bitsRemaining;
          byte >>= 1;
        }
        if (bitsRemaining == 0 && bytesRemaining == 0) {
          if (reg[0] & 0x80) cpu.requestIrq();
          if (reg[0] & 0x40) restart();
        }
      }
    }
    samples[i] = static_cast<std::uint8_t>(output & 0x7f);
  }
}

void Apu::reset() {
  pulse0_.reset(); pulse1_.reset(); triangle_.reset(); noise_.reset(); dpcm_.reset();
  samples_.fill(0);
  frameInterrupt_ = false;
  clockCount_ = lastCycle_ = 0;
}

void Apu::copyRegisters(std::uint8_t* destination) const {
  std::copy(registerFile_.begin(), registerFile_.end(), destination);
}

void Apu::replayRegisters(const std::uint8_t* source, bool frameIrq, int clock) {
  reset();
  registerFile_.fill(0);
  for (std::uint8_t index = 0; index < 24; ++index) {
    if (index == 0x14) continue;
    write(index, source[index], 0);
  }
  frameInterrupt_ = frameIrq;
  clockCount_ = clock;
}

void Apu::write(std::uint8_t index, std::uint8_t value, int cpuCycle) {
  if (index < registerFile_.size()) registerFile_[index] = value;
  if (cpuCycle < 0) throw std::invalid_argument("negative APU cycle");
  if (index <= 3) pulse0_.write(index, value);
  else if (index <= 7) pulse1_.write(index - 4, value);
  else if (index <= 11) triangle_.write(index - 8, value);
  else if (index <= 15) noise_.write(index - 12, value);
  else if (index <= 0x13) dpcm_.write(index - 0x10, value);
  else if (index == 0x15) {
    statusReg_ = value;
    pulse0_.enabled = (value & 1) != 0;
    pulse1_.enabled = (value & 2) != 0;
    triangle_.enabled = (value & 4) != 0;
    noise_.enabled = (value & 8) != 0;
    dpcm_.enabled = (value & 0x10) != 0;
    if (!pulse0_.enabled) pulse0_.length = 0;
    if (!pulse1_.enabled) pulse1_.length = 0;
    if (!triangle_.enabled) triangle_.length = 0;
    if (!noise_.enabled) noise_.length = 0;
    if (!dpcm_.enabled) dpcm_.bytesRemaining = 0;
    else if (!dpcm_.bytesRemaining) dpcm_.restart();
  } else if (index == 0x17) {
    frameCounter_ = value;
    if (value & 0x40) {
      frameInterrupt_ = false;
      cpu_.clearIrq();
    }
    if (value & 0x80) {
      envelopeLinearClock();
      lengthSweepClock();
    }
  }
  genWave(cpuCycle);
}

std::uint8_t Apu::readStatus() {
  std::uint8_t result = 0;
  if (pulse0_.length) result |= 1;
  if (pulse1_.length) result |= 2;
  if (triangle_.length) result |= 4;
  if (noise_.length) result |= 8;
  if (dpcm_.bytesRemaining) result |= 0x10;
  if (frameInterrupt_) result |= 0x40;
  frameInterrupt_ = false;
  cpu_.clearIrq();
  return result;
}

void Apu::lengthSweepClock() {
  pulse0_.lengthClock(); pulse0_.sweep(0);
  pulse1_.lengthClock(); pulse1_.sweep(1);
  triangle_.lengthClock(); noise_.lengthClock();
}
void Apu::envelopeLinearClock() {
  pulse0_.envelope(); pulse1_.envelope();
  triangle_.linearClock(); noise_.envelope();
}
void Apu::step(int cpuCycle) {
  if (cpuCycle < 0) throw std::invalid_argument("negative APU cycle");
  if (frameCounter_ & 0x80) {
    switch (clockCount_ % 5) {
    case 0: case 2: envelopeLinearClock(); break;
    case 1: case 4: envelopeLinearClock(); lengthSweepClock(); break;
    default: break;
    }
  } else {
    switch (clockCount_ % 4) {
    case 0: case 2: envelopeLinearClock(); break;
    case 1: envelopeLinearClock(); lengthSweepClock(); break;
    case 3:
      envelopeLinearClock(); lengthSweepClock();
      if (!(frameCounter_ & 0x40)) { frameInterrupt_ = true; cpu_.requestIrq(); }
      break;
    }
  }
  genWave(cpuCycle);
  ++clockCount_;
}

void Apu::setAudio(int start, int end) {
  end = std::min(end, samplesPerFrame);
  if (start >= end) return;
  pulse0_.play(start, end); pulse1_.play(start, end);
  triangle_.play(start, end); noise_.play(start, end);
  dpcm_.play(start, end, bus_, cpu_);
}
void Apu::genWave(int cycle) {
  const int start = static_cast<int>(std::floor(lastCycle_ / cyclesPerSample));
  const int end = static_cast<int>(std::floor(cycle / cyclesPerSample));
  lastCycle_ = cycle;
  setAudio(start, end);
}
void Apu::mix() {
  for (int i = 0; i < samplesPerFrame; ++i) {
    const int pulse = pulse0_.samples[i] + pulse1_.samples[i];
    samples_[i] = static_cast<float>(pulseMix[pulse] +
        tndMix[(triangle_.samples[i] * 16 + noise_.samples[i]) * 128 + dpcm_.samples[i]]);
  }
}
void Apu::finish() {
  setAudio(static_cast<int>(std::floor(lastCycle_ / cyclesPerSample)), samplesPerFrame);
  lastCycle_ = 0;
  if (outputEnabled_) mix();
  else samples_.fill(0);
  pulse0_.samples.fill(0); pulse1_.samples.fill(0); triangle_.samples.fill(0);
  noise_.samples.fill(0); dpcm_.samples.fill(0);
}

} // namespace nes
