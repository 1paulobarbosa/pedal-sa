#pragma once

#include <cstdint>

#include "packet.h"

namespace pedalsa {

// Non-blocking UDP listener on 127.0.0.1. Polled once per game frame; it never
// waits, so a missing bridge costs the game nothing.
class UdpReceiver {
public:
    UdpReceiver() = default;
    UdpReceiver(const UdpReceiver&) = delete;
    UdpReceiver& operator=(const UdpReceiver&) = delete;
    ~UdpReceiver();

    bool Open(unsigned short port);
    void Close();
    bool IsOpen() const;

    // Reads every datagram waiting and keeps the newest valid one.
    void Poll(std::uint32_t nowMs);

    bool HasRecent(std::uint32_t nowMs, std::uint32_t maxAgeMs) const;
    const Telemetry& Latest() const { return latest_; }

private:
    std::uintptr_t socket_ = ~std::uintptr_t{0};
    bool wsaStarted_ = false;
    bool hasPacket_ = false;
    std::uint32_t lastPacketMs_ = 0;
    Telemetry latest_;
};

}  // namespace pedalsa
