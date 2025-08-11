import { useState, useEffect } from "react";
import WorkspaceSidebar from "@/components/WorkspaceSidebar";
import ProductivityWorkspace from "@/components/workspaces/ProductivityWorkspace";
import VisualsWorkspace from "@/components/workspaces/VisualsWorkspace";
import EntertainmentWorkspace from "@/components/workspaces/EntertainmentWorkspace";
import ScratchpadWorkspace from "@/components/workspaces/ScratchpadWorkspace";
import SettingsPage from "@/pages/SettingsPage";
import { useLocation, Route, Switch } from "wouter";

const WorkspaceApp = () => {
  const [activeWorkspace, setActiveWorkspace] = useState("productivity");
  const [location] = useLocation();
  const [projectPath, setProjectPath] = useState<string | null>(null);
  
  // Extract path parameter from URL
  useEffect(() => {
    const url = new URL(window.location.href);
    const pathParam = url.searchParams.get('path');
    if (pathParam) {
      const decodedPath = decodeURIComponent(pathParam);
      setProjectPath(decodedPath);
      console.log('WorkspaceApp: Project path from URL:', decodedPath);
    } else {
      // Set current directory as default if no path is provided
      const currentDir = window.location.pathname.split('/').slice(0, -1).join('/');
      if (currentDir) {
        setProjectPath(currentDir);
        console.log('WorkspaceApp: Using current directory as project path:', currentDir);
      }
    }
  }, [location]);

  const renderWorkspace = () => {
    switch (activeWorkspace) {
      case "productivity":
        return <ProductivityWorkspace projectDirectory={projectPath} />;
      case "visuals":
        return <VisualsWorkspace />;
      case "entertainment":
        return <EntertainmentWorkspace />;
      case "scratchpad":
        return <ScratchpadWorkspace />;
      default:
        return <ProductivityWorkspace projectDirectory={projectPath} />;
    }
  };

  return (
    <div className="h-screen bg-background flex">
      <WorkspaceSidebar 
        activeWorkspace={activeWorkspace}
        onWorkspaceChange={setActiveWorkspace}
      />
      <div className="flex-1 overflow-auto">
        <Switch>
          <Route path="/settings">
            <SettingsPage />
          </Route>
          <Route>
            {renderWorkspace()}
          </Route>
        </Switch>
      </div>
    </div>
  );
};

export default WorkspaceApp;