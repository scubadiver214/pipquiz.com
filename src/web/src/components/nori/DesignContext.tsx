"use client";

import { createContext, useContext } from "react";

// Keep client-only surfaces (including portalled Pip) on the server's choice.
export const NoriContext = createContext(false);
export function useNori() {
  return useContext(NoriContext);
}
