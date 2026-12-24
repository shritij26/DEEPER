'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import LoadingSkeleton from './LoadingSkeleton';

export default function ProtectedRoute({ children, adminOnly = false }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace('/login');
    } else if (adminOnly && user.role !== 'ADMIN') {
      router.replace('/dashboard');
    }
  }, [user, loading, adminOnly, router]);

  if (loading || !user || (adminOnly && user.role !== 'ADMIN')) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-24">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  return children;
}

