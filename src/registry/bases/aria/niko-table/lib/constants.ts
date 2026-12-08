/**
 * niko-table — created by Semir N. (Semkoo, https://github.com/Semkoo) with AI assistance.
 *
 * Before reporting anything: please check the changelog first.
 *  - In-repo: ./CHANGELOG.md
 *  - Docs site: https://niko-table.com/changelog
 *
 * Found a bug or have a fix? Open an issue or PR on GitHub so other
 * users (and future LLMs reading this code) benefit:
 * https://github.com/Semkoo/niko-table-registry
 */

/**
 * Data table constants
 * @description Centralized constants for the data table components
 */

/**
 * Delay (ms) before a tooltip inside a data table opens. Deliberately long so
 * header help/sort tooltips don't pop while the assigner is scanning or
 * clicking through sorts — they only appear on a considered hover. React Aria
 * has no tooltip provider, so each table tooltip passes it as
 * `<TooltipTrigger delay={TABLE_TOOLTIP_DELAY_MS} closeDelay={0}>`.
 */
export const TABLE_TOOLTIP_DELAY_MS = 1000

/**
 * Join operator constants for combining multiple filters.
 */
export const JOIN_OPERATORS = {
  /** Logical AND (all filters must match) */
  AND: "and",
  /** Logical OR (any filter can match) */
  OR: "or",
  /** Mixed logic (combination of AND/OR) */
  MIXED: "mixed",
} as const

/**
 * Filter operator constants defining the comparison logic.
 * Naming follows SQL/PostgREST standards (ilike, eq, ne, etc.).
 */
export const FILTER_OPERATORS = {
  /** SQL ILIKE (Case-insensitive search) */
  ILIKE: "ilike",
  /** SQL NOT ILIKE */
  NOT_ILIKE: "not.ilike",
  /** SQL EQUAL (=) */
  EQ: "eq",
  /** SQL NOT EQUAL (!=) */
  NEQ: "neq",
  /** SQL IN (one of) */
  IN: "in",
  /** SQL NOT IN (none of) */
  NOT_IN: "not.in",
  /** Value is null or empty string */
  EMPTY: "empty",
  /** Value is not null and not empty string */
  NOT_EMPTY: "not.empty",
  /** SQL LESS THAN (<) */
  LT: "lt",
  /** SQL LESS THAN OR EQUAL (<=) */
  LTE: "lte",
  /** SQL GREATER THAN (>) */
  GT: "gt",
  /** SQL GREATER THAN OR EQUAL (>=) */
  GTE: "gte",
  /** SQL BETWEEN (range) */
  BETWEEN: "between",
  /** Relative date calculation (e.g., "today", "last-7-days") */
  RELATIVE: "relative",
} as const

/**
 * Filter variant constants defining the UI control type.
 */
export const FILTER_VARIANTS = {
  /** Standard text input */
  TEXT: "text",
  /** Numeric input */
  NUMBER: "number",
  /** Two-value range input */
  RANGE: "range",
  /** Single date picker */
  DATE: "date",
  /** Date range picker */
  DATE_RANGE: "dateRange",
  /** Single select dropdown */
  SELECT: "select",
  /** Multi-select dropdown */
  MULTI_SELECT: "multiSelect",
  /** Checkbox or toggle */
  BOOLEAN: "boolean",
} as const

// ============================================================================
// DERIVED TYPES
// ============================================================================

/** Join operators for combining multiple filters */
export type JoinOperator = (typeof JOIN_OPERATORS)[keyof typeof JOIN_OPERATORS]

/** Filter operators supported by the data table */
export type FilterOperator =
  (typeof FILTER_OPERATORS)[keyof typeof FILTER_OPERATORS]

/** Filter variants supported by the data table (UI control type) */
export type FilterVariant =
  (typeof FILTER_VARIANTS)[keyof typeof FILTER_VARIANTS]

// ============================================================================
// DEFAULT VALUES & UI CONFIG
// ============================================================================

/** Global default values */
export const DEFAULT_VALUES = {
  JOIN_OPERATOR: JOIN_OPERATORS.AND,
  PAGE_SIZE: 10,
  PAGE_INDEX: 0,
} as const

/** System column IDs - used for smart pinning and feature detection */
export const SYSTEM_COLUMN_IDS = {
  /** Row selection checkbox column */
  SELECT: "select",
  /** Row expand/collapse column */
  EXPAND: "expand",
  /** Row actions column (edit, delete, etc.) */
  ACTIONS: "actions",
} as const

/** Array of all system column IDs for filtering */
export const SYSTEM_COLUMN_ID_LIST: string[] = [
  SYSTEM_COLUMN_IDS.SELECT,
  SYSTEM_COLUMN_IDS.EXPAND,
]

/** UI-related constraints and settings */
export const UI_CONSTANTS = {
  /** Max characters allowed for a filter ID */
  FILTER_ID_MAX_LENGTH: 100,
  /** Default max height for scrollable filter popovers */
  MAX_FILTER_DISPLAY_HEIGHT: 300,
  /** Default debounce delay in milliseconds for search inputs */
  DEBOUNCE_DELAY: 300,
} as const

/** Default keyboard shortcut key mappings */
export const KEYBOARD_SHORTCUTS = {
  /** Open/Toggle filter menu */
  FILTER_TOGGLE: "f",
  /** Remove active filter (usually combined with Shift) */
  FILTER_REMOVE: "f",
  /** Close active UI elements */
  ESCAPE: "escape",
  /** Confirm or submit active action */
  ENTER: "enter",
  /** Remove character or navigate back */
  BACKSPACE: "backspace",
  /** Item deletion */
  DELETE: "delete",
} as const

/**
 * Default column width bounds when a column omits `minSize` / `maxSize`.
 * Shared by `DataTableRoot` (defaultColumn) and the resize handle clamp —
 * keep these in constants so root does not import the resize-handle module.
 */
export const DEFAULT_MIN_COLUMN_SIZE = 40
export const DEFAULT_MAX_COLUMN_SIZE = 1000

/** Standard internalized error messages */
export const ERROR_MESSAGES = {
  /** Thrown when using the old global operator pattern */
  DEPRECATED_GLOBAL_JOIN_OPERATOR:
    "Global join operator is deprecated. Use individual filter join operators.",
  /** General configuration error */
  INVALID_FILTER_CONFIGURATION: "Invalid filter configuration provided.",
  /** Thrown when mandatory metadata is missing from columns */
  MISSING_COLUMN_META: "Column metadata is required for filtering.",
} as const
