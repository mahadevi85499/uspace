import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { 
  Briefcase, 
  Palette, 
  Film, 
  FileText, 
  Settings,
  Monitor,
  Cpu,
  HardDrive,
  User,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { useLocation } from "wouter";

interface WorkspaceSidebarProps {
  activeWorkspace: string;
  onWorkspaceChange: (workspace: string) => void;
}

// Utility function to format bytes to human-readable format
const formatBytes = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${sizes[i]}`;
};

// Utility function to format uptime in a human-readable format
const formatUptime = (seconds: number): string => {
  const days = Math.floor(seconds / (3600 * 24));
  const hours = Math.floor((seconds % (3600 * 24)) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  
  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`;
  } else if (hours > 0) {
    return `${hours}h ${minutes}m`;
  } else {
    return `${minutes}m`;
  }
};

const workspaces = [
  { id: "productivity", name: "Productivity", icon: Briefcase, color: "cyber-blue" },
  { id: "visuals", name: "Visuals", icon: Palette, color: "cyber-purple" },
  { id: "entertainment", name: "Entertainment", icon: Film, color: "cyber-pink" },
  { id: "scratchpad", name: "Scratchpad", icon: FileText, color: "cyber-green" },
];

interface SystemMetrics {
  cpu: {
    percentage: number;
    cores: number;
    model: string;
  };
  memory: {
    percentage: number;
    total: number;
    used: number;
    free: number;
  };
  uptime: number;
}

const WorkspaceSidebar = ({ activeWorkspace, onWorkspaceChange }: WorkspaceSidebarProps) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [, navigate] = useLocation();

  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        setLoading(true);
        const response = await fetch('/api/system-metrics');
        if (!response.ok) {
          throw new Error('Failed to fetch system metrics');
        }
        const data = await response.json();
        setMetrics(data);
        setError(null);
      } catch (err) {
        console.error('Error fetching system metrics:', err);
        setError('Failed to load system metrics');
      } finally {
        setLoading(false);
      }
    };

    fetchMetrics();
    
    // Refresh metrics every 5 seconds
    const intervalId = setInterval(fetchMetrics, 5000);
    
    return () => clearInterval(intervalId);
  }, []);

  return (
    <div className={`bg-sidebar border-r border-sidebar-border transition-all duration-300 ${
      isCollapsed ? 'w-16' : 'w-72'
    }`}>
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="p-4 border-b border-sidebar-border">
          <div className="flex items-center justify-between">
            {!isCollapsed && (
              <div>
                <h2 className="text-lg font-semibold text-sidebar-foreground">Workspace</h2>
                <p className="text-sm text-muted-foreground">User</p>
              </div>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="text-sidebar-foreground hover:bg-sidebar-accent"
            >
              {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {/* Workspaces */}
        <div className="flex-1 p-4 space-y-2">
          {workspaces.map((workspace) => {
            const Icon = workspace.icon;
            const isActive = activeWorkspace === workspace.id;
            
            return (
              <Button
                key={workspace.id}
                variant={isActive ? "default" : "ghost"}
                className={`w-full justify-start gap-3 h-12 ${
                  isActive 
                    ? "bg-gradient-primary text-primary-foreground shadow-glow" 
                    : "text-sidebar-foreground hover:bg-sidebar-accent"
                } ${isCollapsed ? 'px-2' : 'px-4'}`}
                onClick={() => onWorkspaceChange(workspace.id)}
              >
                <Icon className="h-5 w-5 flex-shrink-0" />
                {!isCollapsed && <span>{workspace.name}</span>}
              </Button>
            );
          })}
        </div>

        {/* System Monitor */}
        {!isCollapsed && (
          <div className="p-4 space-y-4">
            <Card className="p-4 bg-sidebar-accent/50 border-sidebar-border">
              <div className="flex items-center gap-2 mb-3">
                <Monitor className="h-4 w-4 text-cyber-blue" />
                <span className="text-sm font-medium text-sidebar-foreground">System</span>
                {loading && <span className="text-xs text-muted-foreground ml-auto">Loading...</span>}
                {error && <span className="text-xs text-red-500 ml-auto">{error}</span>}
              </div>
              
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <div className="flex items-center gap-1">
                      <Cpu className="h-3 w-3 text-cyber-purple" />
                      <span>CPU</span>
                      {metrics?.cpu && (
                        <span className="text-[10px] text-muted-foreground ml-1">
                          {metrics.cpu.cores} cores
                        </span>
                      )}
                    </div>
                    <span>{metrics?.cpu?.percentage ?? '—'}%</span>
                  </div>
                  <Progress 
                    value={metrics?.cpu?.percentage ?? 0} 
                    className="h-1.5" 
                  />
                </div>
                
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <div className="flex items-center gap-1">
                      <HardDrive className="h-3 w-3 text-cyber-green" />
                      <span>RAM</span>
                      {metrics?.memory && (
                        <span className="text-[10px] text-muted-foreground ml-1">
                          {formatBytes(metrics.memory.used)} / {formatBytes(metrics.memory.total)}
                        </span>
                      )}
                    </div>
                    <span>{metrics?.memory?.percentage ?? '—'}%</span>
                  </div>
                  <Progress 
                    value={metrics?.memory?.percentage ?? 0} 
                    className="h-1.5" 
                  />
                </div>

                {metrics?.uptime && (
                  <div className="text-xs text-muted-foreground mt-2">
                    Uptime: {formatUptime(metrics.uptime)}
                  </div>
                )}
              </div>
            </Card>
          </div>
        )}

        {/* Footer */}
        <div className="p-4 border-t border-sidebar-border">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-gradient-primary rounded-full flex items-center justify-center">
              <User className="h-4 w-4 text-primary-foreground" />
            </div>
            {!isCollapsed && (
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-sidebar-foreground truncate">User</p>
                <p className="text-xs text-muted-foreground">Administrator</p>
              </div>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="text-sidebar-foreground hover:bg-sidebar-accent"
              onClick={() => navigate('/settings')}
            >
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WorkspaceSidebar;