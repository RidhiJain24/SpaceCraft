function Icon({ children, className = "h-4 w-4", viewBox = "0 0 24 24" }) {
  return (
    <svg
      className={className}
      viewBox={viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function ArrowUpRight({ className }) {
  return (
    <Icon className={className}>
      <path d="M7 17 17 7" />
      <path d="M8 7h9v9" />
    </Icon>
  );
}

export function ArrowRight({ className }) {
  return (
    <Icon className={className}>
      <path d="M4 12h16" />
      <path d="m14 6 6 6-6 6" />
    </Icon>
  );
}

export function MenuIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
    </Icon>
  );
}

export function CloseIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="m6 6 12 12" />
      <path d="m18 6-12 12" />
    </Icon>
  );
}

export function CursorIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="m5 3 6.5 17 2.4-7.1L21 10.5 5 3Z" />
    </Icon>
  );
}

export function WallIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M3 20V4h18" />
      <path d="M3 12h9v8" />
      <path d="M12 4v8h9" />
    </Icon>
  );
}

export function RulerIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="m4 15 11-11 5 5L9 20l-5-5Z" />
      <path d="m8 11 2 2" />
      <path d="m11 8 2 2" />
      <path d="m14 5 2 2" />
    </Icon>
  );
}

export function TypeIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M5 6V4h14v2" />
      <path d="M12 4v16" />
      <path d="M9 20h6" />
    </Icon>
  );
}

export function UndoIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="m9 14-5-5 5-5" />
      <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
    </Icon>
  );
}

export function RedoIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="m15 14 5-5-5-5" />
      <path d="M20 9H10a6 6 0 0 0 0 12h3" />
    </Icon>
  );
}

export function LayersIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 13 9 5 9-5" />
    </Icon>
  );
}

export function PlusIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </Icon>
  );
}

export function MinusIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M5 12h14" />
    </Icon>
  );
}

export function ChevronDownIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="m6 9 6 6 6-6" />
    </Icon>
  );
}

export function LogOutIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M10 4H5v16h5" />
      <path d="m14 8 4 4-4 4" />
      <path d="M18 12H9" />
    </Icon>
  );
}

export function EyeIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </Icon>
  );
}

export function EyeOffIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="m3 3 18 18" />
      <path d="M10.6 5.7A10.8 10.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16.4 16.4 0 0 1-3 3.8" />
      <path d="M6.2 6.9C3.8 8.6 2.5 12 2.5 12S6 18.5 12 18.5c1.4 0 2.7-.3 3.9-.9" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </Icon>
  );
}

export function TrashIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M4 7h16" />
      <path d="M9 7V4h6v3" />
      <path d="m6 7 1 13h10l1-13" />
      <path d="M10 11v5" />
      <path d="M14 11v5" />
    </Icon>
  );
}

export function ArrowLeftIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M20 12H4" />
      <path d="m10 6-6 6 6 6" />
    </Icon>
  );
}

export function SearchIcon({ className }) {
  return (
    <Icon className={className}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </Icon>
  );
}

export function LibraryIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3" />
      <path d="M4 11v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6" />
      <path d="M4 11a2 2 0 0 1 4 0v2h8v-2a2 2 0 0 1 4 0" />
      <path d="M9 19v-3h6v3" />
    </Icon>
  );
}

export function SlidersIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M4 7h9" />
      <path d="M17 7h3" />
      <circle cx="15" cy="7" r="2" />
      <path d="M4 17h3" />
      <path d="M11 17h9" />
      <circle cx="9" cy="17" r="2" />
    </Icon>
  );
}

export function CopyIcon({ className }) {
  return (
    <Icon className={className}>
      <rect x="8" y="8" width="12" height="12" rx="1.5" />
      <path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" />
    </Icon>
  );
}

export function FitIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M9 4H4v5" />
      <path d="M15 4h5v5" />
      <path d="M20 15v5h-5" />
      <path d="M4 15v5h5" />
      <rect x="8.5" y="8.5" width="7" height="7" rx="0.5" />
    </Icon>
  );
}

export function SaveIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M5 4h11l3 3v13H5V4Z" />
      <path d="M8 4v5h7V4" />
      <path d="M8 20v-7h8v7" />
    </Icon>
  );
}

export function CheckIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="m5 12.5 4.5 4.5L19 7" />
    </Icon>
  );
}

export function LockIcon({ className }) {
  return (
    <Icon className={className}>
      <rect x="5" y="11" width="14" height="9" rx="1" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
      <path d="M12 15v2" />
    </Icon>
  );
}

export function UnlockIcon({ className }) {
  return (
    <Icon className={className}>
      <rect x="5" y="11" width="14" height="9" rx="1" />
      <path d="M8 11V8a4 4 0 0 1 7.5-1.8" />
      <path d="M12 15v2" />
    </Icon>
  );
}

export function PencilIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="m4 20 4.2-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z" />
      <path d="m13.5 7.5 3 3" />
    </Icon>
  );
}

export function ChevronUpIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="m6 15 6-6 6 6" />
    </Icon>
  );
}

export function ChevronsUpIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="m6 12 6-6 6 6" />
      <path d="m6 18 6-6 6 6" />
    </Icon>
  );
}

export function ChevronsDownIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="m6 6 6 6 6-6" />
      <path d="m6 12 6 6 6-6" />
    </Icon>
  );
}

export function CheckCircleIcon({ className }) {
  return (
    <Icon className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.5 12.5 2.4 2.4 4.6-5" />
    </Icon>
  );
}

export function CubeIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M12 3.2 20 7.6v8.8L12 20.8 4 16.4V7.6L12 3.2Z" />
      <path d="M4 7.6 12 12l8-4.4" />
      <path d="M12 12v8.8" />
    </Icon>
  );
}

export function ResetViewIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M4.6 12a7.4 7.4 0 1 0 2.2-5.3" />
      <path d="M4 4.6v4h4" />
      <path d="M12 8.4V12l2.5 1.7" />
    </Icon>
  );
}

export function UploadIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M12 15V4" />
      <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
      <path d="M5 15v4h14v-4" />
    </Icon>
  );
}

export function HomeIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="m3.5 10.5 8.5-7 8.5 7" />
      <path d="M5.5 9.5V20h13V9.5" />
      <path d="M9.5 20v-5.5h5V20" />
    </Icon>
  );
}

export function LayoutIcon({ className }) {
  return (
    <Icon className={className}>
      <rect x="3.5" y="4" width="17" height="16" rx="2" />
      <path d="M3.5 10h17" />
      <path d="M10 10v10" />
    </Icon>
  );
}

export function SofaIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M5 11V8.5A2.5 2.5 0 0 1 7.5 6h9A2.5 2.5 0 0 1 19 8.5V11" />
      <path d="M3.5 12.5a1.5 1.5 0 0 1 3 0V16h11v-3.5a1.5 1.5 0 0 1 3 0V18h-17v-5.5Z" />
      <path d="M6 18v1.5M18 18v1.5" />
    </Icon>
  );
}

export function PaletteIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.3 0 2-.8 2-1.8 0-1.2-.9-1.7-.9-2.7 0-.9.7-1.5 1.7-1.5h1.6a4.1 4.1 0 0 0 4.1-4.1c0-3.8-3.7-6.9-8.5-6.9Z" />
      <circle cx="7.8" cy="11.2" r="1" />
      <circle cx="9.8" cy="7.4" r="1" />
      <circle cx="14" cy="7.2" r="1" />
    </Icon>
  );
}

export function CalculatorIcon({ className }) {
  return (
    <Icon className={className}>
      <rect x="5" y="3.5" width="14" height="17" rx="2" />
      <path d="M8.5 7.5h7" />
      <path d="M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01" />
    </Icon>
  );
}

export function SparklesIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="m12 3.5 1.6 4.4 4.4 1.6-4.4 1.6L12 15.5l-1.6-4.4L6 9.5l4.4-1.6L12 3.5Z" />
      <path d="m18.5 15 .8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
      <path d="m5 14 .6 1.7 1.7.6-1.7.6L5 18.6l-.6-1.7-1.7-.6 1.7-.6L5 14Z" />
    </Icon>
  );
}

export function InfoIcon({ className }) {
  return (
    <Icon className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5" />
      <path d="M12 7.8h.01" />
    </Icon>
  );
}

export function HelpCircleIcon({ className }) {
  return (
    <Icon className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.6 9.4a2.5 2.5 0 1 1 4.2 1.8c-.9.7-1.8 1.2-1.8 2.6" />
      <path d="M12 16.8h.01" />
    </Icon>
  );
}

export function ChevronLeftIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="m14.5 6-6 6 6 6" />
    </Icon>
  );
}

export function ChevronRightIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="m9.5 6 6 6-6 6" />
    </Icon>
  );
}

export function ZoomInIcon({ className }) {
  return (
    <Icon className={className}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 4.5 4.5" />
      <path d="M10.5 7.8v5.4M7.8 10.5h5.4" />
    </Icon>
  );
}

export function ZoomOutIcon({ className }) {
  return (
    <Icon className={className}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 4.5 4.5" />
      <path d="M7.8 10.5h5.4" />
    </Icon>
  );
}

export function GridIcon({ className }) {
  return (
    <Icon className={className}>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1" />
    </Icon>
  );
}

export function FolderIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M3.5 7.5A2 2 0 0 1 5.5 5.5h4l2 2h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-9Z" />
    </Icon>
  );
}

export function ShareIcon({ className }) {
  return (
    <Icon className={className}>
      <circle cx="17.5" cy="5.5" r="2.5" />
      <circle cx="6.5" cy="12" r="2.5" />
      <circle cx="17.5" cy="18.5" r="2.5" />
      <path d="m8.7 10.8 6.6-4M8.7 13.2l6.6 4" />
    </Icon>
  );
}

export function UsersIcon({ className }) {
  return (
    <Icon className={className}>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 19.5c.4-3.1 2.6-4.9 5.5-4.9s5.1 1.8 5.5 4.9" />
      <path d="M15.5 5.4a3.1 3.1 0 0 1 0 5.2" />
      <path d="M17.2 14.9c1.8.5 3 1.9 3.3 4.1" />
    </Icon>
  );
}

export function BellIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5l1.5-1.5Z" />
      <path d="M10 19.5a2.1 2.1 0 0 0 4 0" />
    </Icon>
  );
}

export function ShieldIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M12 3.5 19 6v5.4c0 4.2-2.8 7.3-7 9.1-4.2-1.8-7-4.9-7-9.1V6l7-2.5Z" />
      <path d="m9 12 2.1 2.1L15.2 10" />
    </Icon>
  );
}

export function HistoryIcon({ className }) {
  return (
    <Icon className={className}>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.3-5.4L4.5 8.8" />
      <path d="M4.5 4.5v4.3h4.3" />
      <path d="M12 8v4.2l2.8 1.7" />
    </Icon>
  );
}
