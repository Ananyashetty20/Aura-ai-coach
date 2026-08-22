"use client";

import Particles from "react-tsparticles";
import { loadFull } from "tsparticles";

export default function ParticlesBackground() {
  // Legacy component, not currently mounted anywhere. react-tsparticles and
  // tsparticles are on mismatched majors here and export incompatible Engine
  // types, so the init callback stays loosely typed.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const particlesInit = async (main: any) => {
    await loadFull(main);
  };

  return (
    <Particles
      id="tsparticles"
      init={particlesInit}
      options={{
        fullScreen: {
          enable: true,
          zIndex: 0,
        },

        background: {
          color: {
            value: "#020617",
          },
        },

        particles: {
          number: {
            value: 80,
          },

          color: {
            value: "#3b82f6",
          },

          links: {
            enable: true,
            color: "#3b82f6",
            distance: 150,
            opacity: 0.3,
          },

          move: {
            enable: true,
            speed: 1,
          },

          size: {
            value: 2,
          },

          opacity: {
            value: 0.5,
          },
        },
      }}
    />
  );
}