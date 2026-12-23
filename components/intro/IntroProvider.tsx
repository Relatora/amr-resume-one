"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import dynamic from "next/dynamic";
import { currentHoliday, type Holiday } from "@/lib/holidays";
import { useContent } from "@/components/providers/ContentProvider";
import ProjectIntro from "@/components/intro/ProjectIntro";
import PhoneIntro from "@/components/intro/PhoneIntro";

// Only fetched on a holiday (lib/holidays.ts).
const loadGreeting = () => import("@/components/holiday/HolidayGreeting");
const HolidayGreeting = dynamic(loadGreeting, { ssr: false });

// The intro plays on the first page load of a browser session. sessionStorage
// (not localStorage) is the point: a returning visitor in a new session sees
// it once more, but reloading or navigating back within a visit does not.
const SEEN_KEY = "resume-intro-seen";
// Holds the day last greeted, so a holiday greets once per visit and day.
const GREETED_KEY = "resume-holiday-greeted";

// Phones and tablets get PhoneIntro instead of the ad-style spot. Keep the
// query in step with public/theme-init.js, which covers the page before it.
const PHONE_QUERY = "(pointer: coarse), (max-width: 767px)";

interface IntroContextValue {
  open: boolean;
  play: () => void;
  // Bumped every time the intro closes, so the replay button can pulse and
  // show the visitor where the spot went.
  landings: number;
  // No holiday greeting is on or still to come, so the name can wear its hat.
  greeted: boolean;
}

const IntroContext = createContext<IntroContextValue | null>(null);

function markSeen(): boolean {
  try {
    if (sessionStorage.getItem(SEEN_KEY)) return false;
    sessionStorage.setItem(SEEN_KEY, "1");
    return true;
  } catch {
    // Storage blocked (private mode, sandboxed preview): play on every load
    // rather than never, since the visitor can always skip it.
    return true;
  }
}

function markGreeted(day: string): boolean {
  try {
    if (sessionStorage.getItem(GREETED_KEY) === day) return false;
    sessionStorage.setItem(GREETED_KEY, day);
    return true;
  } catch {
    return true;
  }
}

export function IntroProvider({ children }: { children: React.ReactNode }) {
  const { content } = useContent();
  const projects = content.projects ?? [];
  const brand = content.personal.name.split(" ")[0];
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState(false);
  const [landings, setLandings] = useState(0);
  const [greeting, setGreeting] = useState<Holiday | null>(null);
  const [greeted, setGreeted] = useState(false);

  // The page's black hole waits for the greeting as it does for the intro.
  const greet = useCallback((holiday: Holiday) => {
    document.documentElement.classList.add("intro-open");
    setGreeting(holiday);
  }, []);

  const play = useCallback(() => {
    // Set here rather than in an effect: the black hole must not start its
    // arrival in the frames before the intro renders.
    document.documentElement.classList.add("intro-open");
    setPhone(window.matchMedia(PHONE_QUERY).matches);
    setOpen(true);
  }, []);

  // Autoplay once, after hydration. Skipped for deep links (/#contact): that
  // visitor came for a specific section and an intro would be in the way.
  useEffect(() => {
    // The pre-paint cover from theme-init.js has done its job either way: the
    // intro takes over from it in this same commit, or there is no intro.
    const uncover = () => document.documentElement.classList.remove("intro-pending");
    const holiday = currentHoliday();
    if (holiday) void loadGreeting();
    if (projects.length === 0 || window.location.hash) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGreeted(true);
      return uncover();
    }
    // Runs post-hydration on purpose: the server cannot know whether this
    // session has already seen the intro.
    if (markSeen()) play();
    else if (holiday && markGreeted(holiday.day)) greet(holiday);
    else setGreeted(true);
    // Two frames on, the intro itself has painted and the cover can go.
    requestAnimationFrame(() => requestAnimationFrame(uncover));
    // Only on mount: editing projects later must not restart the spot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    setLandings((n) => n + 1);
    const holiday = currentHoliday();
    if (holiday) {
      markGreeted(holiday.day);
      return greet(holiday);
    }
    document.documentElement.classList.remove("intro-open");
    setGreeted(true);
  }, [greet]);

  const revealed = useCallback(() => {
    document.documentElement.classList.remove("intro-open");
    setGreeted(true);
  }, []);

  return (
    <IntroContext.Provider value={{ open, play, landings, greeted }}>
      {children}
      <ProjectIntro
        open={open && !phone && projects.length > 0}
        projects={projects}
        brand={brand}
        onClose={close}
      />
      {open && phone && projects.length > 0 && (
        <PhoneIntro projects={projects} brand={brand} onClose={close} />
      )}
      {greeting && !open && (
        <HolidayGreeting
          holiday={greeting}
          brand={brand}
          onReveal={revealed}
          onDone={() => setGreeting(null)}
        />
      )}
    </IntroContext.Provider>
  );
}

export function useIntro() {
  const ctx = useContext(IntroContext);
  if (!ctx) throw new Error("useIntro must be used within IntroProvider");
  return ctx;
}
