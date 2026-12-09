import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import type { AuthorizedProjectReport } from "@/lib/dal/export";

const STATUS_LABELS: Record<string, string> = {
  todo: "To Do",
  "in-progress": "In Progress",
  "in-review": "In Review",
  done: "Done",
};

const PRIORITY_LABELS: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: "Helvetica", color: "#1a1a1a" },
  title: { fontSize: 20, fontWeight: 700, marginBottom: 2 },
  subtitle: { fontSize: 9, color: "#666666", marginBottom: 20 },
  sectionTitle: { fontSize: 12, fontWeight: 700, marginTop: 16, marginBottom: 8 },
  statsRow: { flexDirection: "row", marginBottom: 4, gap: 10 },
  statBox: {
    flex: 1,
    padding: 10,
    borderWidth: 1,
    borderColor: "#e2e2e2",
    borderRadius: 4,
  },
  statLabel: { fontSize: 8, color: "#666666", marginBottom: 3 },
  statValue: { fontSize: 16, fontWeight: 700 },
  tableHeaderRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#1a1a1a",
    paddingBottom: 4,
    marginBottom: 4,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#eeeeee",
    paddingVertical: 4,
  },
  headerCell: { fontSize: 8, fontWeight: 700, textTransform: "uppercase", color: "#444444" },
  cellTitle: { flex: 3, paddingRight: 6 },
  cellStatus: { flex: 1 },
  cellPriority: { flex: 1 },
  cellAssignee: { flex: 2 },
  emptyText: { fontSize: 9, color: "#666666", marginTop: 4 },
});

export function ProjectReportDocument({ project, tasks, analytics }: AuthorizedProjectReport) {
  const completionRate =
    analytics.total > 0 ? Math.round((analytics.byStatus.done / analytics.total) * 100) : 0;

  const statCards = [
    { label: "Total Tasks", value: analytics.total },
    { label: "Completed", value: analytics.byStatus.done },
    { label: "Overdue", value: analytics.overdue },
    { label: "Completion Rate", value: `${completionRate}%` },
  ];

  return (
    <Document title={`${project.name} - Clarix Report`}>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>{project.name}</Text>
        <Text style={styles.subtitle}>
          Generated {new Date().toLocaleDateString("en-US", { dateStyle: "medium" })} ·{" "}
          {project.status === "archived" ? "Archived project" : "Active project"}
        </Text>

        <Text style={styles.sectionTitle}>Summary</Text>
        <View style={styles.statsRow}>
          {statCards.map((stat) => (
            <View key={stat.label} style={styles.statBox}>
              <Text style={styles.statLabel}>{stat.label}</Text>
              <Text style={styles.statValue}>{stat.value}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Tasks ({tasks.length})</Text>

        {tasks.length === 0 ? (
          <Text style={styles.emptyText}>This project has no tasks yet.</Text>
        ) : (
          <>
            <View style={styles.tableHeaderRow}>
              <Text style={[styles.headerCell, styles.cellTitle]}>Title</Text>
              <Text style={[styles.headerCell, styles.cellStatus]}>Status</Text>
              <Text style={[styles.headerCell, styles.cellPriority]}>Priority</Text>
              <Text style={[styles.headerCell, styles.cellAssignee]}>Assignee</Text>
            </View>
            {tasks.map((task) => (
              <View key={task._id} style={styles.tableRow} wrap={false}>
                <Text style={styles.cellTitle}>{task.title}</Text>
                <Text style={styles.cellStatus}>{STATUS_LABELS[task.status]}</Text>
                <Text style={styles.cellPriority}>{PRIORITY_LABELS[task.priority]}</Text>
                <Text style={styles.cellAssignee}>{task.assignee?.name ?? "Unassigned"}</Text>
              </View>
            ))}
          </>
        )}
      </Page>
    </Document>
  );
}
