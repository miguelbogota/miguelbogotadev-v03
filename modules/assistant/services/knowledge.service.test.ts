import { projectFixture } from '@/testing';

const getProjects = vi.hoisted(() => vi.fn());

vi.mock('@/modules/project/server', () => ({ projectService: { getProjects } }));

describe('knowledgeService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getProjects.mockResolvedValue([
      {
        ...projectFixture,
        id: 'incident-intelligence',
        companyName: 'Mercado Libre',
        role: 'Senior Software Engineer',
        industry: 'E-commerce',
        tags: ['AWS', 'PostgreSQL', 'Incident response'],
        metadata: {
          assistantContext: 'Miguel owned an AI-assisted incident response platform.',
        },
      },
      {
        ...projectFixture,
        id: 'nvc-platform',
        displayName: 'NVC Platform',
        companyName: 'NVC',
        role: 'Software Engineer',
        industry: 'Education',
        tags: ['Azure', 'SQL Server'],
        metadata: {
          assistantContext: 'Miguel delivered a cloud platform on Microsoft Azure.',
        },
      },
    ]);
  });

  it('should return only compact assistant-facing project properties', async () => {
    const { knowledgeService } = await import('./knowledge.service');

    await expect(knowledgeService.getSummarizedProjects()).resolves.toEqual([
      {
        displayName: projectFixture.displayName,
        companyName: 'Mercado Libre',
        role: 'Senior Software Engineer',
        industry: 'E-commerce',
        tags: ['AWS', 'PostgreSQL', 'Incident response'],
        summary: projectFixture.summary,
        assistantContext: 'Miguel owned an AI-assisted incident response platform.',
      },
      {
        displayName: 'NVC Platform',
        companyName: 'NVC',
        role: 'Software Engineer',
        industry: 'Education',
        tags: ['Azure', 'SQL Server'],
        summary: projectFixture.summary,
        assistantContext: 'Miguel delivered a cloud platform on Microsoft Azure.',
      },
    ]);
  });

  it('should return complete projects matching any summarized field', async () => {
    const { knowledgeService } = await import('./knowledge.service');

    const results = await knowledgeService.searchProjects('azure education');

    expect(results).toEqual([
      expect.objectContaining({
        id: 'nvc-platform',
        content: projectFixture.content,
        tags: ['Azure', 'SQL Server'],
      }),
    ]);
  });

  it('should return no projects for an empty or unmatched query', async () => {
    const { knowledgeService } = await import('./knowledge.service');

    await expect(knowledgeService.searchProjects('')).resolves.toEqual([]);
    await expect(knowledgeService.searchProjects('kubernetes')).resolves.toEqual([]);
  });
});
