/**
 * `default`: a job seeker with one Resume, a filled-in Career Story and two
 * Jobs. Edit freely; `npm run e2e:seed` and every test run reset the account
 * to this.
 */
import type { PersonaFixture } from "../fixture";

export const defaultPersona: PersonaFixture = {
  documents: [
    {
      key: "resume",
      type: "resume",
      displayName: "Priya Raman Resume",
      targetRole: "Data Engineer",
      isDefault: true,
      file: "e2e/personas/default/resume.rtf",
      mimeType: "application/rtf",
      markdown: "e2e/personas/default/resume.md",
    },
  ],

  jobs: [
    {
      key: "fleetwise-data-engineer",
      title: "Data Engineer",
      company: "Fleetwise",
      status: "interested",
      url: null,
      location: "Chicago, IL",
      salary: "$140,000 - $165,000",
      workArrangement: "hybrid",
      seniorityLevel: "mid",
      description: `Fleetwise is hiring a Data Engineer to build the pipelines behind our logistics analytics.

## Requirements

- 4+ years of experience as a data engineer
- Strong Python and SQL
- Experience with Airflow or a similar orchestrator
- Experience with a cloud data warehouse such as Snowflake
- Experience on AWS

## Nice to have

- dbt
- Kafka or other streaming tools
- Terraform`,
    },
    {
      key: "lumen-grocers-analytics-engineer",
      title: "Senior Analytics Engineer",
      company: "Lumen Grocers",
      status: "applied",
      url: null,
      location: null,
      salary: null,
      workArrangement: "remote",
      seniorityLevel: "senior",
      description: `Lumen Grocers is looking for a Senior Analytics Engineer to own the models our merchandising team reports from.

## Requirements

- 5+ years in analytics or data engineering
- Expert SQL and dbt
- Experience with Snowflake or BigQuery
- Clear writing for non-technical partners

## Nice to have

- Looker
- Python`,
    },
  ],

  profile: {
    summary: {
      headline: "Data engineer with 6 years of experience building batch and streaming data pipelines in Python and SQL on AWS.",
      seniority: "senior",
      currentTitle: "Senior Data Engineer",
      targetRoles: ["Data Engineer"],
      totalMonths: 96,
    },
    positions: [
      {
        key: "northwind",
        employer: "Northwind Logistics",
        title: "Senior Data Engineer",
        titleFamily: "Data Engineer",
        location: null,
        employmentType: "full_time",
        start: "2021",
        end: "present",
        isCurrent: true,
        months: 60,
        peopleManaged: null,
        skillKeys: ["python", "airflow", "snowflake", "dbt"],
        evidence: [],
      },
      {
        key: "brightside",
        employer: "Brightside Health",
        title: "Data Engineer",
        titleFamily: "Data Engineer",
        location: null,
        employmentType: "full_time",
        start: "2018",
        end: "2021",
        isCurrent: false,
        months: 36,
        peopleManaged: null,
        skillKeys: ["python", "postgresql", "terraform"],
        evidence: [],
      },
    ],
    skills: [
      { key: "python", name: "Python", aliases: [], category: "hard_skill", months: 96, lastUsed: "present", positionKeys: ["northwind", "brightside"], evidence: [] },
      { key: "airflow", name: "Airflow", aliases: [], category: "tool", months: 60, lastUsed: "present", positionKeys: ["northwind"], evidence: [] },
      { key: "snowflake", name: "Snowflake", aliases: [], category: "tool", months: 60, lastUsed: "present", positionKeys: ["northwind"], evidence: [] },
      { key: "dbt", name: "dbt", aliases: [], category: "tool", months: 60, lastUsed: "present", positionKeys: ["northwind"], evidence: [] },
      { key: "postgresql", name: "PostgreSQL", aliases: [], category: "tool", months: 36, lastUsed: "2021", positionKeys: ["brightside"], evidence: [] },
      { key: "terraform", name: "Terraform", aliases: [], category: "tool", months: 36, lastUsed: "2021", positionKeys: ["brightside"], evidence: [] },
    ],
    roles: [{ key: "data-engineer", titleFamily: "Data Engineer", months: 96, positionKeys: ["northwind", "brightside"] }],
    education: [
      {
        key: "uiuc",
        school: "University of Illinois Urbana-Champaign",
        degree: "B.S.",
        field: "Computer Science",
        start: null,
        end: "2018",
        evidence: [],
      },
    ],
    certifications: [],
    languages: [],
    accomplishments: [
      {
        key: "warehouse-costs",
        text: "Cut warehouse costs 30% by partitioning and clustering large Snowflake tables",
        metric: "30%",
        positionKey: "northwind",
        evidence: [],
      },
    ],
  },
};
