"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import {
  motion,
  AnimatePresence,
  useScroll,
  useMotionValueEvent,
  type Variants,
} from "framer-motion";
import {
  Menu,
  X,
  Home,
  Calculator,
  BookOpen,
  LogIn,
  LayoutDashboard,
} from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

/*
  Composant 21st.dev "scroll-navigation-menu" (spaceboydavey), adapté :
  items français, wordmark provisoire, CTA, contenu de démo retiré.
  Navbar complète en haut de page, hamburger flottant après 100px de scroll.
  Le slot d'authentification lit la session côté client (la landing reste
  statique) : tant que l'état est inconnu, il n'affiche rien pour éviter le
  flash du mauvais bouton.
*/

interface MenuItem {
  id: number;
  title: string;
  url: string;
  icon: React.ReactNode;
}

interface ScrollNavbarProps {
  menuItems?: MenuItem[];
  className?: string;
}

const defaultMenuItems: MenuItem[] = [
  { id: 1, title: "Accueil", url: "/", icon: <Home className="h-5 w-5" /> },
  {
    id: 2,
    title: "Simulateur",
    url: "/simulateur",
    icon: <Calculator className="h-5 w-5" />,
  },
  {
    id: 3,
    title: "Guides",
    url: "/guides",
    icon: <BookOpen className="h-5 w-5" />,
  },
];

const menuVariants: Variants = {
  closed: {
    opacity: 0,
    scale: 0.8,
    y: -50,
    transition: {
      type: "spring",
      stiffness: 300,
      damping: 30,
      when: "afterChildren",
      staggerChildren: 0.05,
      staggerDirection: -1,
    },
  },
  open: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      type: "spring",
      stiffness: 300,
      damping: 30,
      when: "beforeChildren",
      staggerChildren: 0.1,
    },
  },
};

const itemVariants: Variants = {
  closed: { y: 20, opacity: 0, scale: 0.8 },
  open: {
    y: 0,
    opacity: 1,
    scale: 1,
    transition: { type: "spring", stiffness: 400, damping: 25 },
  },
};

const hamburgerVariants: Variants = {
  normal: { rotate: 0, scale: 1 },
  scrolled: { rotate: 360, scale: 1.1 },
};

export const ScrollNavbar: React.FC<ScrollNavbarProps> = ({
  menuItems = defaultMenuItems,
  className = "",
}) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [hoveredItem, setHoveredItem] = useState<number | null>(null);
  // null = état de session inconnu (premier rendu) : slot auth vide.
  const [connecte, setConnecte] = useState<boolean | null>(null);

  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, "change", (latest) => {
    setIsScrolled(latest > 100);
  });

  useEffect(() => {
    const supabase = createClient();
    // onAuthStateChange émet la session courante dès l'abonnement
    // (INITIAL_SESSION), puis chaque connexion/déconnexion.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setConnecte(session != null);
    });
    return () => subscription.unsubscribe();
  }, []);

  const toggleMenu = () => setIsMenuOpen(!isMenuOpen);

  return (
    <>
      {/* Navbar complète, visible en haut de page */}
      <motion.nav
        initial={{ y: 0, opacity: 1 }}
        animate={{
          y: isScrolled ? -100 : 0,
          opacity: isScrolled ? 0 : 1,
        }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
        className={`fixed top-0 left-0 right-0 z-50 border-b border-border bg-background/80 backdrop-blur-md ${className}`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            {/* Wordmark (provisoire, nom définitif à choisir) */}
            <motion.div
              className="flex-shrink-0"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Link href="/" className="flex items-center gap-2.5">
                <span className="inline-block h-6 w-6 rounded-md bg-secondary" />
                <span className="text-lg font-bold tracking-tight text-foreground">
                  Mes biens
                </span>
              </Link>
            </motion.div>

            {/* Menu desktop */}
            <div className="hidden md:block">
              <div className="flex items-baseline space-x-4">
                {menuItems.map((item) => (
                  <motion.div
                    key={item.id}
                    className="relative"
                    onMouseEnter={() => setHoveredItem(item.id)}
                    onMouseLeave={() => setHoveredItem(null)}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <Link
                      href={item.url}
                      className="flex items-center space-x-2 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {item.icon}
                      <span>{item.title}</span>
                    </Link>
                    {hoveredItem === item.id && (
                      <motion.div
                        layoutId="navbar-hover"
                        className="absolute inset-0 -z-10 rounded-md bg-muted"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                      />
                    )}
                  </motion.div>
                ))}
              </div>
            </div>

            {/* CTA desktop + bouton menu mobile */}
            <div className="flex items-center gap-3">
              {connecte === true && (
                <Link
                  href="/app"
                  className="hidden rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-transform hover:scale-105 md:inline-flex"
                >
                  Mon espace
                </Link>
              )}
              {connecte === false && (
                <>
                  <Link
                    href="/connexion"
                    className="hidden rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground md:inline-flex"
                  >
                    Se connecter
                  </Link>
                  <Link
                    href="/inscription"
                    className="hidden rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-transform hover:scale-105 md:inline-flex"
                  >
                    Commencer
                  </Link>
                </>
              )}
              <div className="md:hidden">
                <motion.button
                  onClick={toggleMenu}
                  aria-label="Ouvrir le menu"
                  className="rounded-md p-2 text-foreground focus:outline-none"
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                >
                  <Menu className="h-6 w-6" />
                </motion.button>
              </div>
            </div>
          </div>
        </div>
      </motion.nav>

      {/* Hamburger flottant, visible après scroll */}
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{
          scale: isScrolled ? 1 : 0,
          opacity: isScrolled ? 1 : 0,
        }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
        className="fixed top-6 right-6 z-50"
      >
        <motion.button
          onClick={toggleMenu}
          aria-label="Ouvrir le menu"
          className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg"
          variants={hamburgerVariants}
          animate={isScrolled ? "scrolled" : "normal"}
          whileHover={{ scale: 1.1, rotate: 180 }}
          whileTap={{ scale: 0.9 }}
        >
          <Menu className="h-6 w-6" />
        </motion.button>
      </motion.div>

      {/* Menu flottant */}
      <AnimatePresence>
        {isMenuOpen && (
          <>
            {/* Fond assombri */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm"
              onClick={toggleMenu}
            />

            {/* Conteneur du menu */}
            <motion.div
              variants={menuVariants}
              initial="closed"
              animate="open"
              exit="closed"
              className="fixed top-1/2 left-1/2 z-50 -translate-x-1/2 -translate-y-1/2"
            >
              <div className="relative min-w-[300px] rounded-3xl border border-border bg-card p-8 shadow-2xl">
                {/* Fermer */}
                <motion.button
                  onClick={toggleMenu}
                  aria-label="Fermer le menu"
                  className="absolute top-4 right-4 rounded-full p-2 text-foreground hover:bg-muted"
                  whileHover={{ scale: 1.1, rotate: 90 }}
                  whileTap={{ scale: 0.9 }}
                >
                  <X className="h-5 w-5" />
                </motion.button>

                {/* Items (+ espace ou connexion selon la session) */}
                <div className="mt-8 space-y-4">
                  {[
                    ...menuItems,
                    ...(connecte === true
                      ? [
                          {
                            id: 100,
                            title: "Mon espace",
                            url: "/app",
                            icon: <LayoutDashboard className="h-5 w-5" />,
                          },
                        ]
                      : connecte === false
                        ? [
                            {
                              id: 100,
                              title: "Se connecter",
                              url: "/connexion",
                              icon: <LogIn className="h-5 w-5" />,
                            },
                          ]
                        : []),
                  ].map((item) => (
                    <motion.div
                      key={item.id}
                      variants={itemVariants}
                      whileHover={{ scale: 1.05, x: 10 }}
                      whileTap={{ scale: 0.95 }}
                    >
                      <Link
                        href={item.url}
                        onClick={toggleMenu}
                        className="group flex items-center space-x-4 rounded-xl p-4 transition-colors hover:bg-muted"
                      >
                        <motion.div
                          className="text-secondary"
                          whileHover={{ rotate: 360 }}
                          transition={{ duration: 0.3 }}
                        >
                          {item.icon}
                        </motion.div>
                        <span className="text-lg font-medium text-muted-foreground group-hover:text-foreground">
                          {item.title}
                        </span>
                      </Link>
                    </motion.div>
                  ))}
                </div>

                {/* Points décoratifs */}
                <motion.div
                  className="absolute -top-2 -left-2 h-4 w-4 rounded-full bg-secondary"
                  animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                />
                <motion.div
                  className="absolute -bottom-2 -right-2 h-3 w-3 rounded-full bg-zinc-500"
                  animate={{ scale: [1, 1.3, 1], opacity: [0.3, 0.8, 0.3] }}
                  transition={{
                    duration: 2.5,
                    repeat: Infinity,
                    ease: "easeInOut",
                    delay: 0.5,
                  }}
                />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
