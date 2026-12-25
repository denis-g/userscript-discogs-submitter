import { loadSetting, saveSetting } from '@/libs/storage';
import { detectPageTheme } from './page-theme';

const THEME_CHOICES = ['light', 'dark', 'auto'] as const;
const THEME_SETTING = 'theme';

/** What the user chooses in the theme menu. */
export type ThemeChoice = typeof THEME_CHOICES[number];

/** The color theme of the widget. */
export type Theme = Exclude<ThemeChoice, 'auto'>;

/**
 * Keeps the color theme of the widget: the one the user chose, else the one of the store's page, else
 * the one of the system. The `is-dark` class on the widget root swaps the palette variables.
 */
export class ThemeController {
  private readonly element: HTMLElement;
  private readonly darkSystemQuery = window.matchMedia('(prefers-color-scheme: dark)');
  private choice: ThemeChoice = loadSetting(THEME_SETTING, THEME_CHOICES, 'auto');

  /**
   * @param element - The root element of the widget.
   */
  constructor(element: HTMLElement) {
    this.element = element;

    this.refresh();

    this.darkSystemQuery.addEventListener('change', () => this.refresh());
  }

  /**
   * Tells what the user chose.
   *
   * @returns The choice; `auto` before the first one.
   */
  public getChoice(): ThemeChoice {
    return this.choice;
  }

  /**
   * Applies and saves the choice of the user.
   *
   * @param choice - A theme, or `auto` to follow the page and the system.
   */
  public choose(choice: ThemeChoice): void {
    this.choice = choice;

    saveSetting(THEME_SETTING, choice);

    this.refresh();
  }

  /**
   * Applies the theme again: the page may look different than at the last time.
   */
  public refresh(): void {
    this.element.classList.toggle('is-dark', this.getTheme() === 'dark');
  }

  private getTheme(): Theme {
    if (this.choice !== 'auto') {
      return this.choice;
    }

    return detectPageTheme() ?? (this.darkSystemQuery.matches ? 'dark' : 'light');
  }
}
