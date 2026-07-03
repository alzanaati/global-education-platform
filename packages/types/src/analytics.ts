export interface PlatformAnalytics {
  totalUsers: number;
  totalInstructors: number;
  publishedCourses: number;
  totalEnrollments: number;
  activeEnrollments: number;
  completedEnrollments: number;
  revenueCents: number;
}

export interface InstructorAnalytics {
  courses: number;
  publishedCourses: number;
  totalEnrollments: number;
  completedEnrollments: number;
  completionRate: number;
  revenueCents: number;
}

export interface CourseAnalytics {
  courseId: string;
  enrollments: number;
  activeEnrollments: number;
  completedEnrollments: number;
  completionRate: number;
  averageProgressPct: number;
  revenueCents: number;
}
