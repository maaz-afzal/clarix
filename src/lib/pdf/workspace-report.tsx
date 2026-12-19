import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import type { AuthorizedWorkspaceReport } from "@/lib/dal/export";

const STATUS_LABELS: Record<string, string> = {
  active: "Active",
  archived: "Archived",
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
  cellName: { flex: 3, paddingRight: 6 },
  cellStatus: { flex: 1 },
  cellTasks: { flex: 1 },
  cellCompleted: { flex: 1 },
  cellOverdue: { flex: 1 },
  emptyText: { fontSize: 9, color: "#666666", marginTop: 4 },
});

export function WorkspaceReportDocument({
  workspace,
  projects,
  totals,
}: AuthorizedWorkspaceReport) {
  const completionRate =
    totals.taskCount > 0
      ? Math.round((totals.completedCount / totals.taskCount) * 100)
      : 0;

  const statCards = [
    { label: "Projects", value: projects.length },
    { label: "Total Tasks", value: totals.taskCount },
    { label: "Completion Rate", value: `${completionRate}%` },
    { label: "Overdue", value: totals.overdueCount },
  ];

  return (
    <Document title={`${workspace.name} - Clarix Workspace Report`}>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>{workspace.name}</Text>
        <Text style={styles.subtitle}>
          Generated {new Date().toLocaleDateString("en-US", { dateStyle: "medium" })}{" "}
          · Workspace summary across all projects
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

        <Text style={styles.sectionTitle}>Projects ({projects.length})</Text>

        {projects.length === 0 ? (
          <Text style={styles.emptyText}>This workspace has no projects yet.</Text>
        ) : (
          <>
            <View style={styles.tableHeaderRow}>
              <Text style={[styles.headerCell, styles.cellName]}>Project</Text>
              <Text style={[styles.headerCell, styles.cellStatus]}>Status</Text>
              <Text style={[styles.headerCell, styles.cellTasks]}>Tasks</Text>
              <Text style={[styles.headerCell, styles.cellCompleted]}>Completed</Text>
              <Text style={[styles.headerCell, styles.cellOverdue]}>Overdue</Text>
            </View>
            {projects.map((project) => (
              <View key={project._id} style={styles.tableRow} wrap={false}>
                <Text style={styles.cellName}>{project.name}</Text>
                <Text style={styles.cellStatus}>
                  {STATUS_LABELS[project.status] ?? project.status}
                </Text>
                <Text style={styles.cellTasks}>{project.taskCount}</Text>
                <Text style={styles.cellCompleted}>{project.completedCount}</Text>
                <Text style={styles.cellOverdue}>{project.overdueCount}</Text>
              </View>
            ))}
          </>
        )}
      </Page>
    </Document>
  );
}
