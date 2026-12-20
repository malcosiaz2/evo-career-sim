'use client';

import React, { useEffect, useState } from 'react';
import { CareerState, ProPlayer } from '@/types/fgc';
import CharacterCreator from '@/components/CharacterCreator';
import CareerDashboard from '@/components/CareerDashboard';

const STORAGE_KEY = 'evo_career_sim_v1';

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
      cash: 1000,
      proPoints: 0,
      stamina: 100,
      hype: 15,
      sponsors: [],
      history: [],
      headToHead: {},
      customPlayers: [],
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
        Loading EVO Career Simulator...
      </div>
    );
  }

  if (!career) {
    return <CharacterCreator onCreate={handleCreatePlayer} />;
  }

  return (
    <CareerDashboard
      career={career}
      onUpdateCareer={updateCareer}
      onResetCareer={handleResetCareer}
    />
  );
}
