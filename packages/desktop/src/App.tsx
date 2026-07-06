import { useEffect } from "react";
import { Route, Switch, Redirect, Router } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { useSession } from "./lib/session";
import { installOutboxAutoFlush } from "./lib/sync";
import { Login } from "./pages/login";
import { Shell } from "./pages/shell";
import { ExamRunner } from "./pages/exam-runner";
import { Review } from "./pages/review";

export function App() {
  const { student } = useSession();

  useEffect(() => {
    if (student) return installOutboxAutoFlush();
  }, [student]);

  if (!student) {
    return (
      <Router hook={useHashLocation}>
        <Switch>
          <Route path="/login" component={Login} />
          <Route>{() => <Redirect to="/login" />}</Route>
        </Switch>
      </Router>
    );
  }

  return (
    <Router hook={useHashLocation}>
      <Switch>
        <Route path="/login">{() => <Redirect to="/" />}</Route>
        {/* Exam runner + review are full-screen, outside the shell */}
        <Route path="/exam/:examId" component={ExamRunner} />
        <Route path="/review/:attemptId" component={Review} />
        {/* Shell owns dashboard / scheduled / finished / profile */}
        <Route path="/:section?" component={Shell} />
      </Switch>
    </Router>
  );
}
