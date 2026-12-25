import { useEffect, useRef, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import type { User } from "../types";
import Button from "./Button";
import ButtonLink from "./ButtonLink";
import Icon from "./Icon";
import styles from "./UserMenu.module.css";

type UserMenuProps = {
  user: User;
};

export default function UserMenu({ user }: UserMenuProps) {
  const { logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // While the menu is open, a click outside or Escape closes it
  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  async function handleSignOut() {
    setIsSigningOut(true);
    await logout();
    setIsSigningOut(false);
  }

  return (
    <div className={styles.userMenu} ref={menuRef}>
      <button
        type="button"
        className={styles.trigger}
        aria-expanded={isOpen}
        aria-controls="user-menu"
        aria-label={`Account of ${user.name}`}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <span className={styles.avatar}>{user.name.charAt(0)}</span>
        <Icon name="chevron-down" size={16} />
      </button>
      {isOpen && (
        <div id="user-menu" className={styles.panel}>
          <p className={styles.name}>{user.name}</p>
          <p className={styles.detail}>{user.email}</p>
          <p className={styles.detail}>
            <span className={styles.role}>{user.role}</span> account
          </p>
          <div className={styles.actions}>
            <ButtonLink to="/profile" variant="secondary" onClick={() => setIsOpen(false)}>
              Profile
            </ButtonLink>
            <Button variant="secondary" isLoading={isSigningOut} onClick={handleSignOut}>
              Sign out
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
