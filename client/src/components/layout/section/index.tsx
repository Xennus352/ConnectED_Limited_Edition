import { FC } from "react";

interface SectionPropsI {
  id: string;
  title?: string;
  children: React.ReactNode;
  className?: string;
}

const Section: FC<SectionPropsI> = ({ id, title, children, className }) => {
  return (
    <section id={id} className={`w-full min-w-0 space-y-5 ${className ?? ""}`}>
      {title ? (
        <header className="liquid-hero flex items-center justify-between gap-4 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <span
              aria-hidden="true"
              className="h-7 w-1.5 shrink-0 rounded-full bg-[linear-gradient(180deg,hsl(var(--accent-primary)),hsl(var(--accent-secondary)))] shadow-[0_0_16px_hsl(var(--accent-primary)/0.65)]"
            />
            <h1 className="font-display text-xl font-bold tracking-tight text-foreground truncate sm:text-2xl">
              {title}
            </h1>
          </div>
        </header>
      ) : null}
      <div className="min-w-0">{children}</div>
    </section>
  );
};

export default Section;
