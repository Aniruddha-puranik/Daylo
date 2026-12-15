'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { PROJECT_COLORS, type Project, type ProjectColor } from '@/lib/db/schema';
import { createProject, updateProject } from '@/lib/db/tasks';
import styles from './ProjectDialog.module.css';

export function ColorPicker({ value, onChange }: { value: ProjectColor; onChange: (color: ProjectColor) => void }) {
  return (
    <div className={styles.colors} role="radiogroup" aria-label="Colour">
      {PROJECT_COLORS.map((color) => (
        <button
          key={color}
          type="button"
          role="radio"
          aria-checked={value === color}
          aria-label={color}
          className={styles.swatch}
          style={{ '--swatch': `var(--${color})` } as React.CSSProperties}
          onClick={() => onChange(color)}
        />
      ))}
    </div>
  );
}

/** Create a project, or rename / recolour one when `project` is given. */
export function ProjectDialog({ open, onClose, project }: { open: boolean; onClose: () => void; project?: Project }) {
  return (
    <Dialog open={open} onClose={onClose} title={project ? 'Edit project' : 'New project'}>
      {open && <ProjectForm project={project} onClose={onClose} />}
    </Dialog>
  );
}

function ProjectForm({ project, onClose }: { project?: Project; onClose: () => void }) {
  const [name, setName] = useState(project?.name ?? '');
  const [color, setColor] = useState<ProjectColor>(project?.color ?? 'sage');
  const router = useRouter();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (project) {
      await updateProject(project.id, { name: trimmed, color });
    } else {
      const created = await createProject(trimmed, color);
      router.push(`/projects/${created.id}`);
    }
    onClose();
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <label className="field">
        <span>Name</span>
        <input
          data-autofocus
          className="input"
          value={name}
          maxLength={80}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Home, Work, Side project"
        />
      </label>
      <div className="field">
        <span>Colour</span>
        <ColorPicker value={color} onChange={setColor} />
      </div>
      <div className={styles.actions}>
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={!name.trim()}>
          {project ? 'Save' : 'Create project'}
        </button>
      </div>
    </form>
  );
}
