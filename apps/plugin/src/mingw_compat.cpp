// Only for the clang + MinGW-w64 (i686) build; MSVC does not compile this file.
//
// libstdc++ 13's <iostream> emits `.globl _ZSt21ios_base_library_initv` as raw
// assembly, without the leading underscore that 32-bit Windows adds to C++
// symbols, so the linker looks for a name the library does not export (it
// exports __ZSt21ios_base_library_initv). This defines the raw name and
// forwards to the real function, which also keeps the stream initialisation.
#if defined(__MINGW32__) && defined(__i386__)

namespace std {
void ios_base_library_init();
}

extern "C" void pedalsa_ios_base_library_init() __asm__("_ZSt21ios_base_library_initv");
extern "C" void pedalsa_ios_base_library_init() { std::ios_base_library_init(); }

#endif
