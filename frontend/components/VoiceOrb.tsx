"use client";

import { motion } from "framer-motion";

export default function VoiceOrb() {
  return (
    <motion.div
      animate={{
        scale: [1, 1.15, 1],
      }}
      transition={{
        duration: 3,
        repeat: Infinity,
      }}
      className="voice-orb"
    >
      <div className="voice-core" />
    </motion.div>
  );
}