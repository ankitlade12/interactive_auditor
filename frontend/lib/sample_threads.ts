// Sample conversation threads for demonstration

export interface SampleThread {
    id: string;
    title: string;
    category: "slack" | "email" | "meeting" | "project";
    description: string;
    thread: string;
}

export const SAMPLE_THREADS: SampleThread[] = [
    {
        id: "slack-q4",
        title: "Q4 Presentation",
        category: "slack",
        description: "Typical Slack thread with hedges and unclear ownership",
        thread: `Sarah: Hey team, can someone take the lead on the Q4 presentation?
Mike: I can probably help with that.
Sarah: Great! When can you have a draft ready?
Mike: ASAP, I'll try to get something together.
Lisa: Sounds good to me.
Sarah: @Mike please make sure to include the revenue numbers from Jake's team.
Mike: Will do.`,
    },
    {
        id: "email-proposal",
        title: "Client Proposal Review",
        category: "email",
        description: "Email chain with clear commitments and deadlines",
        thread: `Jennifer: Team, the client needs the proposal by Friday EOD. Can we make that happen?
David: I'll have the technical section done by Wednesday.
Jennifer: Perfect. Maria, can you handle the pricing section?
Maria: Yes, I'll complete the pricing analysis by Thursday morning and send it to David for review.
David: Got it, I'll review Maria's section Thursday afternoon and have final edits to you by Friday noon.
Jennifer: Great. I'll compile everything and send to the client by 5pm Friday.`,
    },
    {
        id: "meeting-sprint",
        title: "Sprint Planning Notes",
        category: "meeting",
        description: "Sprint planning with task assignments and estimates",
        thread: `PM: Let's assign the tickets for this sprint. Alex, can you take the authentication refactor?
Alex: Sure, that's probably a 3-day task. I'll start Monday.
PM: Perfect. Jamie, the dashboard redesign?
Jamie: I can do it, but I'll need design files from the UX team first.
PM: @Sophie can you get those to Jamie by tomorrow?
Sophie: The designs aren't finalized yet. I might be able to share mockups by Wednesday.
Jamie: That works, I'll start with the component structure in the meantime.
PM: Sounds good. Let's check in Wednesday afternoon.`,
    },
    {
        id: "project-launch",
        title: "Product Launch Coordination",
        category: "project",
        description: "Cross-team coordination with dependencies",
        thread: `Product: We're launching the new feature next Monday. Marketing, are the materials ready?
Marketing: The blog post is written. We need final screenshots from Engineering.
Engineering: I'll have the stable build ready by Friday. Screenshots will be available Saturday.
Marketing: Perfect, I'll finalize the blog and schedule it for Monday 9am.
Product: Legal, did you approve the terms update?
Legal: Still reviewing. Should have approval by Thursday.
Product: We need it by Wednesday to update the app. Can you prioritize?
Legal: I'll try to get it done by Wednesday EOD.`,
    },
    {
        id: "slack-bug",
        title: "Critical Bug Response",
        category: "slack",
        description: "Urgent bug fix with quick turnaround",
        thread: `Support: 🚨 Multiple customers reporting checkout failures. This is P0.
Backend: Looking into it now. Seeing database connection timeouts.
DevOps: I'll check the DB cluster health.
Backend: Found the issue - a bad query in the latest deploy. Rolling back now.
DevOps: DB looks healthy, probably just the query bottleneck.
Backend: Rollback complete. Checkout should be working again.
Support: Confirmed, customers are able to checkout now. Thanks team!
Backend: I'll write a postmortem and fix the query properly by tomorrow.`,
    },
];

export function getSampleById(id: string): SampleThread | undefined {
    return SAMPLE_THREADS.find((s) => s.id === id);
}
