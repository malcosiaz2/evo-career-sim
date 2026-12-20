'use client';

import React, { useEffect, useState } from 'react';
import CareerDashboard from '@/components/CareerDashboard';
import PlayerSetup from '@/components/PlayerSetup';
import { CareerState, ProPlayer } from '@/types/fgc';

// New v2 storage key so old bloated SF6/training saves don't clash
const STORAGE_KEY = 'hidden_ones_career_v2';

export default function Home() {
  const [career, setCareer] = useState<CareerState | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setCareer(JSON.parse(saved) as CareerState);
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  const updateCareer = (next: CareerState) => {
    setCareer(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const handleCreatePlayer = (player: ProPlayer) => {
    const initialCareer: CareerState = {
      userPlayer: player,
      seasonYear: 2026,
      eventIndex: 0,
      proPoints: 0,
      totalWins: 0,
      totalLosses: 0,
      history: [],
      matchLog: [],
      headToHead: {},
      customPlayers: [],
      activeTournament: null,
    };
    updateCareer(initialCareer);
  };

  const handleResetCareer = () => {
    setCareer(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-[#090b10] flex items-center justify-center text-slate-400 text-sm">
        Loading The Hidden Ones Career...
      </div>
    );
  }

  if (!career) {
    return <PlayerSetup onSave={handleCreatePlayer} />;
  }

  return (
    <CareerDashboard
      career={career}
      onUpdateCareer={updateCareer}
      onResetCareer={handleResetCareer}
    />
  );
}
