/**
 * A decorative scene for the sign-in and register pages. It draws in the
 * current text colour, so set `text-primary` on a light card or `text-white`
 * on the brand panel. It is purely decorative and hidden from screen readers.
 */
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export function AuthIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 220"
      fill="none"
      aria-hidden="true"
      className={cn("h-auto w-full max-w-xs", className)}
    >
      <ellipse cx="160" cy="196" rx="132" ry="10" fill="currentColor" opacity="0.12" />

      <motion.g
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
      >
        <rect x="52" y="104" width="216" height="84" rx="12" fill="currentColor" opacity="0.14" />
        <path
          d="M52 116a12 12 0 0 1 12-12h62l12 12h130a12 12 0 0 1 12 12v56a12 12 0 0 1-12 12H64a12 12 0 0 1-12-12z"
          fill="currentColor"
          opacity="0.35"
        />
        <rect x="52" y="128" width="216" height="60" rx="10" fill="currentColor" opacity="0.6" />
      </motion.g>

      <motion.g
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
      >
        <rect x="104" y="36" width="112" height="136" rx="12" fill="currentColor" opacity="0.2" />
        <rect x="116" y="50" width="88" height="10" rx="5" fill="currentColor" opacity="0.5" />
        <rect x="116" y="70" width="64" height="8" rx="4" fill="currentColor" opacity="0.3" />
        <rect x="116" y="86" width="76" height="8" rx="4" fill="currentColor" opacity="0.3" />
        <circle cx="160" cy="136" r="22" fill="currentColor" opacity="0.9" />
        <path
          d="M150 136l7 7 13-14"
          stroke="#ffffff"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </motion.g>

      <motion.g
        initial={{ opacity: 0, x: -12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.45, delay: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <rect x="26" y="72" width="60" height="44" rx="8" fill="currentColor" opacity="0.85" />
        <rect x="38" y="84" width="24" height="5" rx="2.5" fill="#ffffff" opacity="0.8" />
        <rect x="38" y="95" width="36" height="5" rx="2.5" fill="#ffffff" opacity="0.5" />
      </motion.g>

      <motion.g
        initial={{ opacity: 0, x: 12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.45, delay: 0.55, ease: [0.22, 1, 0.36, 1] }}
      >
        <rect x="234" y="56" width="60" height="44" rx="8" fill="currentColor" opacity="0.55" />
        <rect x="246" y="68" width="30" height="5" rx="2.5" fill="#ffffff" opacity="0.8" />
        <rect x="246" y="79" width="20" height="5" rx="2.5" fill="#ffffff" opacity="0.5" />
      </motion.g>

      <motion.circle
        cx="284"
        cy="150"
        r="6"
        fill="currentColor"
        opacity="0.4"
        animate={{ y: [0, -4, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.circle
        cx="34"
        cy="30"
        r="4"
        fill="currentColor"
        opacity="0.35"
        animate={{ y: [0, 4, 0] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
      />
    </svg>
  );
}
