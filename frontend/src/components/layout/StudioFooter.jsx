export default function StudioFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-charcoal/10 bg-ivory">
      <div className="mx-auto flex max-w-[90rem] flex-col gap-2 px-6 py-7 font-sans text-[0.78rem] text-taupe sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
        <p className="font-medium text-charcoal/80">© {year} SpaceCraft</p>
        <p>Designed for rooms worth living in.</p>
      </div>
    </footer>
  );
}
