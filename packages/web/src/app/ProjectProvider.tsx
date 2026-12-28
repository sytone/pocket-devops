import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { setActiveProject } from '@/api/client';
import { readStored, storageKey, writeStored } from '@/lib/storage';

interface ProjectState {
  /** The Azure DevOps project every request is scoped to. */
  project: string;
  defaultProject: string;
  organization: string;
  setProject: (name: string) => void;
}

const ProjectContext = createContext<ProjectState | null>(null);

interface ProjectProviderProps {
  defaultProject: string;
  organization: string;
  children: ReactNode;
}

export function ProjectProvider({ defaultProject, organization, children }: ProjectProviderProps) {
  // Project names only mean something within one organization, so the choice is remembered per organization.
  const key = storageKey('project', { organization });
  const [project, setProjectState] = useState(() => readStored(key) ?? defaultProject);

  // Set synchronously so the first query of a render already carries the header.
  setActiveProject(project);
  useEffect(() => {
    setActiveProject(project);
    return () => setActiveProject(undefined);
  }, [project]);

  const setProject = useCallback(
    (name: string) => {
      setProjectState(name);
      writeStored(key, name);
    },
    [key],
  );

  const value = useMemo(
    () => ({ project, defaultProject, organization, setProject }),
    [project, defaultProject, organization, setProject],
  );
  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProject(): ProjectState {
  const value = useContext(ProjectContext);
  if (!value) throw new Error('useProject must be used inside ProjectProvider');
  return value;
}
