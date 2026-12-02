'use client';
import React, { useState, useEffect } from 'react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion';

import { useVelora, useNow, useEngine } from '../lib/velora/store';
import { getAdminSession } from '../lib/velora/security';
import { Loading, Toaster } from '../components/velora/ui';
import { AdminPinGateModal } from '../components/velora/SmartServices';
import LandingPage from '../components/velora/LandingPage';
import ResidentPortal from '../components/velora/ResidentPortal';
import AdminPortal from '../components/velora/AdminPortal';

export default function Home({ initialView = 'landing' }) {
  useEngine();
  const state = useVelora();
  const now = useNow(1000);
  const shouldReduceMotion = useReducedMotion();
  const [view, setView] = useState(initialView === 'admin' ? 'landing' : initialView);
  const [pinModalOpen, setPinModalOpen] = useState(false);

  const handleSwitchView = (targetView) => {
    if (targetView === 'admin') {
      if (getAdminSession()) {
        setView('admin');
      } else {
        setPinModalOpen(true);
      }
    } else {
      setView(targetView);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const v = params.get('view') || initialView;
    const timer = window.setTimeout(() => {
      if (v === 'admin') {
        if (getAdminSession()) setView('admin');
        else setPinModalOpen(true);
      } else if (v === 'resident' || v === 'landing') {
        setView(v);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialView]);

  if (!state) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="vp-root">
          <Loading />
        </div>
      </MotionConfig>
    );
  }

  const content = (
    <AnimatePresence mode="wait">
      <motion.div
        key={view}
        className="w-full min-w-0 max-w-full"
        initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
        transition={
          shouldReduceMotion
            ? { duration: 0 }
            : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
        }
      >
        {view === 'landing' && (
          <LandingPage
            state={state}
            now={now}
            onSwitchView={handleSwitchView}
          />
        )}
        {view === 'resident' && (
          <ResidentPortal
            state={state}
            now={now}
            onSwitchView={handleSwitchView}
          />
        )}
        {view === 'admin' && (
          <AdminPortal
            state={state}
            now={now}
            onSwitchView={handleSwitchView}
          />
        )}
      </motion.div>
    </AnimatePresence>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="vp-root">
        {content}

        <AdminPinGateModal
          open={pinModalOpen}
          onSuccess={() => {
            setPinModalOpen(false);
            setView('admin');
          }}
          onCancel={() => setPinModalOpen(false)}
        />
        <Toaster />
      </div>
    </MotionConfig>
  );
}
