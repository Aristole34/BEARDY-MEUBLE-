"use client";

import { useEffect } from "react";

const TARGETS = [
  ".bw-category-card",
  ".bw-detail-gallery",
  ".bw-detail-copy",
  ".bw-cart-line",
  ".bw-checkout",
  ".bw-order-card",
  ".bw-profile-card",
  ".bw-account-panel",
  ".bw-favorite-card",
  ".bw-catalog-head",
  ".bw-catalog-tools",
  ".bw-catalog-chips",
  ".mp-editorial-hero-copy",
  ".mp-editorial-hero-visual",
  ".mp-scandi-banner-copy",
  ".mp-scandi-banner-visual",
  ".mp-editorial-about > *",
  ".mp-collection-card",
  ".mp-material-card",
  ".mp-interior-card",
  ".mp-editorial-product",
  ".mp-editorial-image-panel",
  ".mp-editorial-section > *",
].join(",");

export function GlobalScrollMotion() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    const observed = new WeakSet<Element>();
    // Reveal each element once. Never hide it again when it leaves the
    // viewport; toggling visibility on every scroll caused flicker/jumps.
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("mp-global-visible");
        observer.unobserve(entry.target);
      });
    }, {
      threshold: 0.08,
      rootMargin: "0px 0px -3% 0px",
    });

    const scan = () => {
      document.querySelectorAll(TARGETS).forEach((element) => {
        if (observed.has(element)) return;
        observed.add(element);
        element.classList.add("mp-global-reveal");
        observer.observe(element);
      });
    };

    scan();
    const mutations = new MutationObserver(scan);
    mutations.observe(document.body, { childList: true, subtree: true });

    return () => {
      mutations.disconnect();
      observer.disconnect();
    };
  }, []);

  return null;
}
