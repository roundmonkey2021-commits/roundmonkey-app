import { Link, useLocation, useNavigate } from "react-router";
import {
  BarChart3,
  FileText,
  History,
  Settings as SettingsIcon,
  Moon,
  Sun,
  TrendingUp,
  BrainCircuit,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Heart,
  Shield,
  BookOpen,
  LogOut,
  User,
  Target,
  FlaskConical,
  LayoutDashboard,
} from "lucide-react";
import { Button } from "./ui/button";
import { useTheme } from "../hooks/useTheme";
import { useAuth } from "../contexts/AuthContext";
import { useState } from "react";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { user, signOut } = useAuth();

  // renamed default expanded group
  const [expandedItems, setExpandedItems] = useState<string[]>([
    "Analytics",
  ]);

  const isDark = theme === "dark";

  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  // icon colors
  const getIconColor = (name: string) => {
    switch (name) {
      case "Analytics":
        return "text-blue-500";

      case "Performance Metrics":
      case "Performance V2":
        return "text-blue-500";

      case "Emotion Overview":
        return "text-rose-500";

      case "Discipline Overview":
        return "text-cyan-500";

      case "Setup Overview":
        return "text-teal-500";

      case "Routine Tracker":
        return "text-emerald-500";

      case "Daily Journal":
        return "text-amber-500";

      case "Trade Journal":
        return "text-violet-500";

      case "History":
        return "text-orange-500";

      case "Research Lab":
        return "text-indigo-500";

      case "Settings":
        return "text-zinc-500";

      default:
        return "text-neutral-500";
    }
  };

  const navigation = [
    {
      name: "Dashboard",
      href: "/",
      icon: LayoutDashboard,
    },
    {
      name: "Analytics",
      href: "/dashboard/performance-metrics",
      icon: BrainCircuit,
      submenu: [
        {
          name: "Performance Metrics",
          href: "/dashboard/performance-metrics",
          icon: BarChart3,
        },
        {
          name: "Performance V2",
          href: "/dashboard/performance-metrics-v2",
          icon: TrendingUp,
        },
        {
          name: "Emotion Overview",
          href: "/dashboard/emotion-overview",
          icon: Heart,
        },
        {
          name: "Setup Overview",
          href: "/dashboard/setup-overview",
          icon: Target,
        },
        {
          name: "Discipline Overview",
          href: "/dashboard/discipline-overview",
          icon: Shield,
        },
        {
          name: "Routine Analytics",
          href: "/dashboard/routine-analytics",
          icon: CheckSquare,
        },
        {
          name: "Journal Analytics",
          href: "/dashboard/journal-analytics",
          icon: BookOpen,
        },
      ],
    },

    {
      name: "Routine Tracker",
      href: "/routines",
      icon: CheckSquare,
    },

    {
      name: "Daily Journal",
      href: "/daily-journal",
      icon: BookOpen,
    },

    {
      name: "Research Lab",
      href: "/research-lab",
      icon: FlaskConical,
    },

    {
      name: "Trade Entry",
      href: "/journal",
      icon: FileText,
    },

    {
      name: "History",
      href: "/history",
      icon: History,
    },

    {
      name: "Settings",
      href: "/settings",
      icon: SettingsIcon,
    },
  ];

  const isActive = (path: string) => {
    if (path === "/") {
      return location.pathname.startsWith("/dashboard");
    }

    return (
      location.pathname === path ||
      location.pathname.startsWith(`${path}/`)
    );
  };

  const toggleExpand = (itemName: string) => {
    setExpandedItems((prev) =>
      prev.includes(itemName)
        ? prev.filter((name) => name !== itemName)
        : [...prev, itemName],
    );
  };

  return (
    <aside
      className={`
        w-[250px] h-full flex flex-col flex-shrink-0
        ${
          isDark
            ? "bg-zinc-950/95 backdrop-blur border-zinc-800"
            : "bg-neutral-50/95 backdrop-blur border-neutral-200"
        }
        border-r fixed lg:sticky lg:top-0 lg:h-screen z-40
        transition-transform duration-300 ease-in-out
        ${
          isOpen
            ? "translate-x-0"
            : "-translate-x-full lg:translate-x-0"
        }
      `}
    >
      {/* Logo */}
      <div className="px-5 py-6 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
              isDark
                ? "bg-zinc-800 border-zinc-700"
                : "bg-white border-neutral-200"
            }`}
          >
            <span
              className={`text-lg font-black tracking-tight ${
                isDark
                  ? "text-white"
                  : "text-neutral-900"
              }`}
            >
              R
            </span>
          </div>

          <div>
            <h1
              className={`font-bold tracking-tight ${
                isDark
                  ? "text-zinc-100"
                  : "text-neutral-900"
              }`}
            >
              RMC
            </h1>

            <p
              className={`text-xs ${
                isDark
                  ? "text-zinc-500"
                  : "text-neutral-500"
              }`}
            >
              Performance OS
            </p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
        {navigation.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          const hasSubmenu =
            item.submenu && item.submenu.length > 0;

          const isExpanded = expandedItems.includes(
            item.name,
          );

          return (
            <div key={item.name}>
              {hasSubmenu ? (
                <>
                  <button
                    onClick={() =>
                      toggleExpand(item.name)
                    }
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-2xl text-sm font-medium transition-colors ${
                      active
                        ? isDark
                          ? "bg-zinc-900 text-white ring-1 ring-zinc-700"
                          : "bg-white text-neutral-950 ring-1 ring-neutral-200 shadow-sm"
                        : isDark
                          ? "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-300"
                          : "text-neutral-600 hover:bg-white hover:text-neutral-900"
                    }`}
                  >
                    <Icon
                      className={`size-5 ${getIconColor(
                        item.name,
                      )}`}
                    />

                    <span className="flex-1 text-left">
                      {item.name}
                    </span>

                    {isExpanded ? (
                      <ChevronDown className="size-4" />
                    ) : (
                      <ChevronRight className="size-4" />
                    )}
                  </button>

                  {isExpanded && (
                    <div className="ml-4 mt-1 space-y-1">
                      {item.submenu.map((subItem) => {
                        const SubIcon = subItem.icon;
                        const subActive = isActive(
                          subItem.href,
                        );

                        return (
                          <Link
                            key={subItem.name}
                            to={subItem.href}
                            onClick={onClose}
                            className={`flex items-center gap-3 px-3 py-3 rounded-2xl text-sm font-medium transition-colors ${
                              subActive
                                ? isDark
                                  ? "bg-zinc-900 text-white ring-1 ring-zinc-700"
                                  : "bg-white text-neutral-950 ring-1 ring-neutral-200 shadow-sm"
                                : isDark
                                  ? "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-300"
                                  : "text-neutral-600 hover:bg-white hover:text-neutral-900"
                            }`}
                          >
                            <SubIcon
                              className={`size-4 ${getIconColor(
                                subItem.name,
                              )}`}
                            />

                            {subItem.name}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <Link
                  to={item.href}
                  onClick={onClose}
                  className={`flex items-center gap-3 px-3 py-3 rounded-2xl text-sm font-medium transition-colors ${
                    active
                      ? isDark
                        ? "bg-zinc-900 text-white ring-1 ring-zinc-700"
                        : "bg-white text-neutral-950 ring-1 ring-neutral-200 shadow-sm"
                      : isDark
                        ? "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-300"
                        : "text-neutral-600 hover:bg-white hover:text-neutral-900"
                  }`}
                >
                  <Icon
                    className={`size-5 ${getIconColor(
                      item.name,
                    )}`}
                  />

                  {item.name}
                </Link>
              )}
            </div>
          );
        })}
      </nav>

      {/* Bottom */}
      <div
        className={`px-3 py-4 border-t ${
          isDark
            ? "border-zinc-800"
            : "border-neutral-200"
        } space-y-3`}
      >
        {user && (
          <div
            className={`p-3 rounded-2xl ${
              isDark
                ? "bg-zinc-800"
                : "bg-neutral-100"
            }`}
          >
            <div className="flex items-center gap-3 mb-2">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.displayName}
                  className="size-8 rounded-full object-cover"
                />
              ) : (
                <div
                  className={`size-8 rounded-full flex items-center justify-center text-xs font-medium ${
                    isDark
                      ? "bg-zinc-700 text-zinc-300"
                      : "bg-neutral-200 text-neutral-600"
                  }`}
                >
                  {user.displayName.charAt(0).toUpperCase()}
                </div>
              )}

              <div className="flex-1 min-w-0">
                <p
                  className={`text-sm font-medium truncate ${
                    isDark
                      ? "text-zinc-100"
                      : "text-neutral-900"
                  }`}
                >
                  {user.displayName}
                </p>

                <p
                  className={`text-xs truncate ${
                    isDark
                      ? "text-zinc-400"
                      : "text-neutral-500"
                  }`}
                >
                  {user.email}
                </p>
              </div>
            </div>

            <Button
              variant="ghost"
              onClick={handleSignOut}
              className="w-full justify-start gap-2 px-2 h-8 text-xs text-red-600 hover:text-red-700 hover:bg-red-50"
            >
              <LogOut className="size-3.5" />
              Sign Out
            </Button>
          </div>
        )}

        <Button
          variant="ghost"
          onClick={toggleTheme}
          className="w-full justify-start gap-3 px-3 h-11 rounded-2xl"
        >
          {theme === "dark" ? (
            <>
              <Sun className="size-5" />
              <span className="text-sm">
                Light Mode
              </span>
            </>
          ) : (
            <>
              <Moon className="size-5" />
              <span className="text-sm">
                Dark Mode
              </span>
            </>
          )}
        </Button>
      </div>
    </aside>
  );
}
