import React, { createContext, useContext, useState, useEffect } from 'react';

interface PatchContextType {
  patchVersion: string;
}

const PatchContext = createContext<PatchContextType>({ patchVersion: '14.9.1' });

export function PatchProvider({ children }: { children: React.ReactNode }) {
  const [patchVersion, setPatchVersion] = useState<string>('14.9.1');

  useEffect(() => {
    fetch('/api/meta/versions')
      .then(res => res.json())
      .then(data => {
        if (data && data.length > 0) {
          setPatchVersion(data[0]);
        }
      })
      .catch(err => console.error('Failed to load patch version:', err));
  }, []);

  return (
    <PatchContext.Provider value={{ patchVersion }}>
      {children}
    </PatchContext.Provider>
  );
}

export function usePatch() {
  return useContext(PatchContext);
}
