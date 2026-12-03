/** Date in format yyyy-mm-dd. */
export type ProjectDate =
  `${number}${number}${number}${number}-${number}${number}-${number}${number}`;

/** Image asset used by a portfolio project. */
export type ProjectMedia = {
  /** Image file path or URL. */
  src: string;
  /** Accessible text describing the image. */
  alt: string;
};

/** External resource associated with a project or initiative. */
export type ProjectLink = {
  /** Display text and accessible name for the link. */
  label: string;
  /** Boxicons class names for the external resource. */
  icon: string;
  /** URL to the external resource. */
  url: string;
};

/** A focused body of work completed within a larger experience. */
export type ProjectInitiative = {
  /** Identifier matching the initiative Markdown filename. */
  id: string;
  /** User-facing initiative title. */
  displayName: string;
  /** Short preview shown before expanding the initiative. */
  summary: string;
  /** Detailed project description in Markdown format. */
  content: string;
  /** Position held while contributing to the initiative. */
  role: string;
  /** Initiative industry or product domain. */
  industry: string;
  /** Technologies and relevant keywords. */
  tags: string[];
  /** External resources specific to the initiative. */
  links: ProjectLink[];
};

/**
 * Represents a portfolio project with comprehensive details about
 * its scope, implementation, and resources.
 */
export type Project = {
  /** Unique identifier for the project. */
  id: string;
  /** Project start date in format yyyy-mm-dd. */
  startedAt: ProjectDate;
  /** Project end date in format yyyy-mm-dd. */
  endedAt: ProjectDate | null;
  /** Indicates if I'm currently working at that place. */
  isCurrent: boolean;
  /** Indicates if the project is archived. */
  isArchived: boolean;
  /** Project type, e.g., personal, professional, or open-source. */
  type: 'personal' | 'professional' | 'open-source';
  /** Project title. */
  displayName: string;
  /** Brief overview of what the project does. */
  summary: string;
  /** Detailed project description in Markdown format. */
  content: string;
  /** User's role or position in the project. */
  role: string;
  /** Organization or company associated with the project. */
  companyName: string;
  /** Industry, domain, or category (e.g., "Finance", "E-commerce"). */
  industry: string;
  /** Technology stack and relevant keywords. */
  tags: string[];
  /** Compact 3:2 image used by project cards. */
  thumbnail: ProjectMedia;
  /** Wide 1200:630 artwork used by social previews and project details. */
  artwork: ProjectMedia;
  /** External resources related to the project. */
  links: ProjectLink[];
  /** Initiative previews loaded from the project's folder. */
  initiatives: ProjectInitiative[];
  /** Additional metadata for the project. */
  metadata: {
    /** Contextual information for AI-powered features. */
    assistantContext: string;
  };
};
