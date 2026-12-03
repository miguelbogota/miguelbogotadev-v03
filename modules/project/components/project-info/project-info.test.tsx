import { fireEvent, projectFixture, render, screen } from '@/testing';

import { ProjectInfo } from './project-info.component';

vi.mock('@/modules/analytics', () => ({
  analyticsService: {
    trackException: vi.fn(),
    trackLink: vi.fn(),
  },
}));

describe('ProjectInfo', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should use the canonical project title format when shown in the drawer', () => {
    render(<ProjectInfo project={projectFixture} />);

    expect(document.title).toBe(`${projectFixture.displayName} | Miguel Bogota`);
  });

  it('renders project links using their supplied labels, icons, and URLs', () => {
    const project = {
      ...projectFixture,
      links: [{ label: 'Documentation', icon: 'bx bx-book', url: 'https://example.com/docs' }],
    };

    render(<ProjectInfo project={project} />);

    const link = screen.getByRole('link', {
      name: `${project.displayName}: Documentation (opens in a new tab)`,
    });

    expect(link).toHaveAttribute('href', 'https://example.com/docs');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link.querySelector('i')).toHaveClass('bx', 'bx-book');
  });

  it('omits project links when none are provided', () => {
    render(<ProjectInfo project={{ ...projectFixture, links: [] }} />);
    expect(document.querySelector('.project-info .header .links')).not.toBeInTheDocument();
  });

  it('should render project name', () => {
    const mockProject = projectFixture;

    render(<ProjectInfo project={mockProject} />);

    expect(screen.getByText(mockProject.displayName)).toBeInTheDocument();
  });

  it('should render project summary', () => {
    const mockProject = projectFixture;

    render(<ProjectInfo project={mockProject} />);

    expect(screen.getByText(mockProject.summary)).toBeInTheDocument();
  });

  it('should render the required project artwork as the details banner', () => {
    render(<ProjectInfo project={projectFixture} />);

    expect(screen.getByRole('img', { name: projectFixture.artwork.alt })).toHaveAttribute(
      'src',
      projectFixture.artwork.src,
    );
  });

  it('should render project date and role', () => {
    const mockProject = projectFixture;

    render(<ProjectInfo project={mockProject} />);

    expect(screen.getByText(mockProject.startedAt)).toBeInTheDocument();
    expect(screen.getByText(mockProject.role)).toBeInTheDocument();
  });

  it('should render project industry and tags', () => {
    const mockProject = projectFixture;

    render(<ProjectInfo project={mockProject} />);

    expect(screen.getByText(mockProject.industry)).toBeInTheDocument();

    // Check that tags container exists and has content
    const tagsContainer = document.querySelector('.tags');

    expect(tagsContainer).toBeInTheDocument();
    expect(tagsContainer?.textContent).toContain(mockProject.tags[0]);
  });

  it('should render the project Markdown immediately from the project index', () => {
    render(<ProjectInfo project={projectFixture} />);

    expect(
      screen.queryByRole('status', { name: 'Loading project details' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Architecture' })).toBeInTheDocument();
    expect(screen.getByText('server-driven UI')).toHaveProperty('tagName', 'STRONG');
    expect(screen.getByText('Go backend')).toBeInTheDocument();
  });

  it('should reveal initiatives without another request or loading state', () => {
    render(<ProjectInfo project={projectFixture} />);

    const initiativeButton = screen.getByRole('button', {
      name: new RegExp(projectFixture.initiatives[0]?.displayName ?? ''),
    });

    expect(
      screen.queryByRole('status', { name: 'Loading project details' }),
    ).not.toBeInTheDocument();

    fireEvent.click(initiativeButton);

    expect(
      screen.queryByRole('status', { name: 'Loading project details' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Complete architecture case study.')).toBeInTheDocument();
  });

  it('should not render raw HTML from project Markdown', () => {
    const project = {
      ...projectFixture,
      content: 'Safe content\n\n<script data-project-script>window.projectScript = true;</script>',
    };

    render(<ProjectInfo project={project} />);

    expect(screen.getByText('Safe content')).toBeInTheDocument();
    expect(document.querySelector('[data-project-script]')).not.toBeInTheDocument();
  });

  it('should render action buttons when provided', () => {
    const mockProject = projectFixture;

    render(
      <ProjectInfo
        project={mockProject}
        backButton={<button>Back</button>}
        closeButton={<button>Close</button>}
      />,
    );

    expect(screen.getByText('Back')).toBeInTheDocument();
    expect(screen.getByText('Close')).toBeInTheDocument();
  });
});
