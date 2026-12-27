import { useState } from "react";
import { Link, NavLink } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks/useTheme";
import ButtonLink from "./ButtonLink";
import Icon from "./Icon";
import styles from "./Navbar.module.css";
import UserMenu from "./UserMenu";

type NavItem = { to: string; label: string };

export default function Navbar() {
  const { user, isLoading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const navItems: NavItem[] = [
    { to: "/", label: "Rooms" },
    { to: "/schedule", label: "Schedule" },
    { to: "/exams", label: "Exams" },
  ];
  if (user) navItems.push({ to: "/my-bookings", label: "My bookings" });
  if (user?.role === "admin") navItems.push({ to: "/admin", label: "Admin" });

  const nextTheme = theme === "light" ? "dark" : "light";

  return (
    <header className={styles.header}>
      <div className={styles.bar}>
        <Link
          to="/"
          className={styles.logo}
          aria-label="RoomRadar, home"
          onClick={() => setIsMenuOpen(false)}
        >
          <img src={`/logo-${theme}.svg`} alt="" width="44" height="44" />
          <span className={styles.logoText}>RoomRadar</span>
        </Link>

        <nav
          id="main-navigation"
          aria-label="Main"
          className={`${styles.nav} ${isMenuOpen ? styles.navOpen : ""}`}
        >
          <ul className={styles.links}>
            {navItems.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === "/"}
                  className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ""}`}
                  onClick={() => setIsMenuOpen(false)}
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.iconButton}
            aria-label={`Switch to ${nextTheme} mode`}
            onClick={toggleTheme}
          >
            <Icon name={theme === "light" ? "moon" : "sun"} />
          </button>
          {user && <UserMenu user={user} />}
          {!user && !isLoading && <ButtonLink to="/login">Sign in</ButtonLink>}
          <button
            type="button"
            className={`${styles.iconButton} ${styles.menuButton}`}
            aria-label={isMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMenuOpen}
            aria-controls="main-navigation"
            onClick={() => setIsMenuOpen((prev) => !prev)}
          >
            <Icon name={isMenuOpen ? "close" : "menu"} />
          </button>
        </div>
      </div>
    </header>
  );
}
