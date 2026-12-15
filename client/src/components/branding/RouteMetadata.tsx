import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const routes: Record<string, [string, string]> = {
  '/': ['Maze Chase: Troll Mode', 'Chase coins, dodge enemies, and question everything. Three mazes, fourteen tricks, and one Troll King stand between you and victory.'],
  '/play': ['Play | Maze Chase', 'Enter the maze, collect every coin, and survive the tricks in Maze Chase: Troll Mode.'],
  '/leaderboard': ['Leaderboard | Maze Chase', 'Meet the players who survived the maze and its questionable sense of humor.'],
  '/profile': ['Profile | Maze Chase', 'Your scores, victories, and documented encounters with the trolls of Maze Chase.'],
  '/settings': ['Settings | Maze Chase', 'Make yourself comfortable. The maze has other plans. Adjust your Maze Chase settings.'],
  '/trollpedia': ['Trollpedia | Maze Chase', 'Know your enemy. It will not help. Reveal the tricks waiting inside Maze Chase: Troll Mode.'],
};

export default function RouteMetadata() {
  const { pathname } = useLocation();
  useEffect(() => {
    const path = pathname.replace(/\/+$/, '').toLowerCase() || '/';
    const [title, description] = routes[path] ?? ['Level not found | Maze Chase', 'This level does not exist. Find your way back to safety in Maze Chase: Troll Mode.'];
    document.title = title;
    const set = (attribute: 'name' | 'property', key: string, content: string) => {
      let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attribute, key);
        document.head.appendChild(tag);
      }
      tag.content = content;
    };
    set('name', 'description', description);
    set('property', 'og:title', title);
    set('property', 'og:description', description);
    set('property', 'og:url', new URL(pathname, window.location.origin).href);
    set('property', 'og:image', new URL('/branding/og-maze-chase.png', window.location.origin).href);
  }, [pathname]);
  return null;
}
