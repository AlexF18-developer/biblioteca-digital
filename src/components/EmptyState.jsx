import { motion } from 'framer-motion';

export default function EmptyState({ icon: Icon, title, description, children }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-line bg-card/50 px-6 py-16 text-center"
    >
      {Icon && (
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-paper-2 text-ink-soft">
          <Icon className="h-6 w-6" />
        </span>
      )}
      <h3 className="text-xl font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-ink-soft">{description}</p>}
      {children && <div className="mt-6 flex flex-wrap justify-center gap-2">{children}</div>}
    </motion.div>
  );
}
