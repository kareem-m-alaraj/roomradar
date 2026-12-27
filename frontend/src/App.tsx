import { useEffect } from "react";
import type { ReactNode } from "react";
import { useLocation } from "react-router";
import styles from "./App.module.css";
import CheckInBanner from "./components/CheckInBanner";
import Footer from "./components/Footer";
import Navbar from "./components/Navbar";
import RadarBackground from "./components/RadarBackground";
import MyBookingsProvider from "./contexts/MyBookingsContext";

type AppProps = {
  children: ReactNode; // the page for the current route
};

// The layout around every page
export default function App({ children }: AppProps) {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className={styles.app}>
      <a href="#main-content" className={styles.skipLink}>
        Skip to the content
      </a>
      <RadarBackground />
      <Navbar />
      <MyBookingsProvider>
        <CheckInBanner />
        {/* The key makes React replace the element on every page, which plays the entry animation */}
        <main key={pathname} id="main-content" tabIndex={-1} className={styles.main}>
          {children}
        </main>
      </MyBookingsProvider>
      <Footer />
    </div>
  );
}
