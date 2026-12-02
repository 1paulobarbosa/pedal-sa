// winsock2 must come before anything that includes windows.h.
#include <winsock2.h>

#include "udp_receiver.h"

namespace pedalsa {
namespace {

constexpr std::uintptr_t kNoSocket = ~std::uintptr_t{0};
constexpr int kMaxDatagramsPerFrame = 64;

SOCKET AsSocket(std::uintptr_t s) { return static_cast<SOCKET>(s); }

}  // namespace

UdpReceiver::~UdpReceiver() { Close(); }

bool UdpReceiver::Open(unsigned short port) {
    Close();
    WSADATA wsa;
    if (WSAStartup(MAKEWORD(2, 2), &wsa) != 0) return false;
    wsaStarted_ = true;

    const SOCKET s = socket(AF_INET, SOCK_DGRAM, IPPROTO_UDP);
    if (s == INVALID_SOCKET) {
        Close();
        return false;
    }
    u_long nonBlocking = 1;
    ioctlsocket(s, FIONBIO, &nonBlocking);

    sockaddr_in addr{};
    addr.sin_family = AF_INET;
    addr.sin_port = htons(port);
    addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    if (bind(s, reinterpret_cast<const sockaddr*>(&addr), sizeof addr) == SOCKET_ERROR) {
        closesocket(s);
        Close();
        return false;
    }
    socket_ = static_cast<std::uintptr_t>(s);
    return true;
}

void UdpReceiver::Close() {
    if (socket_ != kNoSocket) {
        closesocket(AsSocket(socket_));
        socket_ = kNoSocket;
    }
    if (wsaStarted_) {
        WSACleanup();
        wsaStarted_ = false;
    }
}

bool UdpReceiver::IsOpen() const { return socket_ != kNoSocket; }

void UdpReceiver::Poll(std::uint32_t nowMs) {
    if (!IsOpen()) return;
    unsigned char buf[256];
    for (int i = 0; i < kMaxDatagramsPerFrame; ++i) {
        const int n = recv(AsSocket(socket_), reinterpret_cast<char*>(buf), sizeof buf, 0);
        if (n == SOCKET_ERROR) break;  // WSAEWOULDBLOCK: nothing more waiting
        Telemetry t;
        if (DecodePacket(buf, static_cast<std::size_t>(n), t)) {
            latest_ = t;
            hasPacket_ = true;
            lastPacketMs_ = nowMs;
        }
    }
}

bool UdpReceiver::HasRecent(std::uint32_t nowMs, std::uint32_t maxAgeMs) const {
    return hasPacket_ && nowMs - lastPacketMs_ <= maxAgeMs;
}

}  // namespace pedalsa
