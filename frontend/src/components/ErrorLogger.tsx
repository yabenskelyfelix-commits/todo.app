"use client";

import { useEffect } from "react";
import { logger } from "@/lib/logger";

// Enregistre dans la console les erreurs JavaScript qui ne sont
// attrapées nulle part ailleurs (bug inattendu, promesse rejetée).
export default function ErrorLogger() {
  useEffect(() => {
    function onError(event: ErrorEvent) {
      logger.error(`Erreur non gérée : ${event.message}`, event.error);
    }
    function onRejection(event: PromiseRejectionEvent) {
      logger.error("Promesse rejetée non gérée", event.reason);
    }

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    logger.info("Application démarrée");

    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  return null;
}
