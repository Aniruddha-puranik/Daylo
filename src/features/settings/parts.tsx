import styles from './SettingsView.module.css';

export function Row({ title, hint, children }: { title: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className={styles.row}>
      <div className={styles.rowText}>
        <span className={styles.rowTitle}>{title}</span>
        {hint && <span className="hint">{hint}</span>}
      </div>
      <div className={styles.control}>{children}</div>
    </div>
  );
}

export function Section({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section className={styles.section} id={id}>
      <h2 className="eyebrow">{title}</h2>
      <div className={`card ${styles.card}`}>{children}</div>
    </section>
  );
}
