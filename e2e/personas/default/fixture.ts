/**
 * `default`: a job seeker with two Resumes (a Data Engineer one, which is the
 * Default document, and an Analytics Engineer one), a cover letter, a filled-in Career
 * Story and seven Jobs. Edit freely; `npm run e2e:seed` and every test run reset the account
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
    {
      // A second Resume aimed at analytics roles, so a Job can switch Resumes
      // and get a different Match Report. It leaves out the Airflow, Kafka,
      // AWS and Terraform work the first one leads with.
      key: "analytics-resume",
      type: "resume",
      displayName: "Priya Raman Analytics Engineer Resume",
      targetRole: "Analytics Engineer",
      isDefault: false,
      file: "e2e/personas/default/analytics-resume.rtf",
      mimeType: "application/rtf",
      markdown: "e2e/personas/default/analytics-resume.md",
    },
    {
      key: "cover-letter",
      type: "cover_letter",
      displayName: "Priya Raman Cover Letter",
      targetRole: null,
      // Only a Resume can be the Default document.
      isDefault: false,
      file: "e2e/personas/default/cover-letter.rtf",
      mimeType: "application/rtf",
      markdown: "e2e/personas/default/cover-letter.md",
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
    {
      key: "harbor-transit-platform-engineer",
      title: "Data Platform Engineer",
      company: "Harbor Transit Authority",
      status: "interviewing",
      url: null,
      location: "Seattle, WA",
      salary: "$150,000 - $175,000",
      workArrangement: "hybrid",
      seniorityLevel: "senior",
      description: `Harbor Transit Authority is hiring a Data Platform Engineer to run the platform behind ridership and on-time reporting.

## Requirements

- 5+ years building data platforms
- Python and SQL
- Airflow and Snowflake
- Terraform on AWS

## Nice to have

- Real-time vehicle location data`,
    },
    {
      key: "copperleaf-staff-data-engineer",
      title: "Staff Data Engineer",
      company: "Copperleaf Energy",
      status: "interested",
      url: null,
      location: "Denver, CO",
      salary: "$175,000 - $205,000",
      workArrangement: "remote",
      seniorityLevel: "staff",
      description: `Copperleaf Energy is looking for a Staff Data Engineer to lead the data team behind our home solar products.

## Requirements

- 8+ years in data engineering
- Experience leading a team of engineers
- Python, SQL and Spark
- Streaming data with Kafka

## Nice to have

- IoT or sensor data`,
    },
    {
      key: "quillbook-data-engineer",
      title: "Data Engineer, Growth",
      company: "Quillbook",
      status: "applied",
      url: null,
      location: "New York, NY",
      salary: "$145,000 - $170,000",
      workArrangement: "hybrid",
      seniorityLevel: "mid",
      description: `Quillbook is hiring a Data Engineer for the growth team, building the data our experiments run on.

## Requirements

- 3+ years as a data engineer
- Python and SQL
- dbt and Snowflake
- Experience with A/B testing data

## Nice to have

- Segment or another event pipeline`,
    },
    {
      key: "maple-row-analytics-engineer",
      title: "Analytics Engineer",
      company: "Maple Row Bank",
      status: "closed",
      url: null,
      location: "Chicago, IL",
      salary: null,
      workArrangement: "on_site",
      seniorityLevel: "mid",
      description: `Maple Row Bank is hiring an Analytics Engineer to model the data behind our lending reports.

## Requirements

- 3+ years in analytics engineering
- SQL and dbt
- Experience with financial data`,
    },
    {
      key: "trailhead-outfitters-data-engineer",
      title: "Senior Data Engineer",
      company: "Trailhead Outfitters",
      status: "interested",
      url: null,
      location: "Portland, OR",
      salary: "$155,000 - $180,000",
      workArrangement: "remote",
      seniorityLevel: "senior",
      description: `Trailhead Outfitters is hiring a Senior Data Engineer to build the pipelines behind our inventory and e-commerce analytics.

## Requirements

- 5+ years as a data engineer
- Python and SQL
- Airflow or Dagster
- Snowflake or BigQuery
- AWS

## Nice to have

- dbt
- Retail or e-commerce data`,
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
        skillKeys: ["python", "airflow", "snowflake", "dbt", "spark"],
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
      { key: "spark", name: "Spark", aliases: ["PySpark"], category: "tool", months: 24, lastUsed: "present", positionKeys: ["northwind"], evidence: [] },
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
      {
        key: "mentoring",
        text: "Mentor two junior data engineers and run the team's weekly design review",
        metric: null,
        positionKey: "northwind",
        evidence: [],
      },
      {
        key: "glue-rebuild",
        text: "Cut shipment cleanup run time from three hours to 40 minutes by rebuilding the jobs in PySpark on AWS Glue",
        metric: "3 hours to 40 minutes",
        positionKey: "northwind",
        evidence: [],
      },
      {
        key: "telematics",
        text: "Built a pipeline that ingests GPS and engine telematics from 1,200 trucks every 30 seconds",
        metric: "1,200 trucks",
        positionKey: "northwind",
        evidence: [],
      },
    ],
  },
};
