import React, { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';

/**
 * Structural wrapper component that prevents rendering elements to standard user profiles.
 */
export default function AdminOnly({ children, fallback = null }) {
  const { isAdmin } = useContext(AuthContext);

  if (!isAdmin) {
    return fallback;
  }

  return <>{children}</>;
}