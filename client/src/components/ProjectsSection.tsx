import { useState, useEffect } from 'react';
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useProjects, type Project } from '@/hooks/useProjects';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
  ContextMenuSeparator
} from "@/components/ui/context-menu";
import { 
  Folder, 
  Clock,
  ChevronDown,
  ChevronUp,
  FolderOpen,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Github
} from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { useGitRepo } from '@/hooks/useGitRepo';
import { Link } from "wouter";

interface ProjectsSectionProps {
  initialLimit?: number;
  directoryPath?: string;
  initialPage?: number;
}

const ProjectsSection = ({ 
  initialLimit = 10, 
  directoryPath = "",
  initialPage = 1 
}: ProjectsSectionProps) => {
  const { toast } = useToast();
  const { 
    projects, 
    path, 
    loading, 
    error, 
    pagination, 
    nextPage, 
    prevPage, 
    goToPage 
  } = useProjects(directoryPath, initialPage, initialLimit);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [showGitHubDialog, setShowGitHubDialog] = useState(false);
  const [repoName, setRepoName] = useState('');
  const [githubToken, setGithubToken] = useState('');
  
  // Load saved token from localStorage if available
  useEffect(() => {
    const token = localStorage.getItem('github_access_token');
    if (token) {
      setGithubToken(token);
    }
  }, []);
  const { createAndPushToGitHub } = useGitRepo();
  
  // Filter projects based on search term
  const filteredProjects = projects.filter(project => 
    project.name.toLowerCase().includes(searchTerm.toLowerCase())
  );
  
  // Determine if we need to show the "See more" button
  const hasMoreProjects = filteredProjects.length > initialLimit;
  
  // Determine which projects to display based on showAll state
  const displayedProjects = showAll ? filteredProjects : filteredProjects.slice(0, initialLimit);

  return (
    <>
      <Card className="p-6 bg-card border-primary/20">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Folder className="h-5 w-5 text-cyber-blue" />
            <h2 className="text-xl font-semibold">Projects</h2>
            {pagination && pagination.total > 0 && (
              <Badge variant="outline" className="ml-2">
                {pagination.total} projects
              </Badge>
            )}
          </div>
          <div className="flex gap-2">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  <FolderOpen className="h-4 w-4 mr-2" />
                  Change Path
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Change Directory Path</DialogTitle>
                  <DialogDescription>
                    Enter the directory path to browse projects from.
                  </DialogDescription>
                </DialogHeader>
                <div className="py-4">
                  <Input
                    type="text"
                    placeholder="Enter directory path..."
                    id="dialogDirectoryPathInput"
                    defaultValue={path}
                  />
                </div>
                <DialogFooter>
                  <Button
                    onClick={() => {
                      const inputElement = document.getElementById('dialogDirectoryPathInput') as HTMLInputElement;
                      const newPath = inputElement.value;
                      
                      if (newPath && newPath !== path) {
                        // Update URL with the new path parameter
                        const url = new URL(window.location.href);
                        url.searchParams.set('path', newPath);
                        window.location.href = url.toString();
                        
                        toast({
                          title: "Directory Changed",
                          description: `Changed to: ${newPath}`,
                        });
                      }
                    }}
                  >
                    Confirm
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>
        
        {/* Search input */}
        <div className="relative mb-4">
          <Input
            type="text"
            placeholder="Search projects..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
          <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
            <svg className="w-4 h-4 text-gray-500" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 20 20">
              <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="m19 19-4-4m0-7A7 7 0 1 1 1 8a7 7 0 0 1 14 0Z"/>
            </svg>
          </div>
        </div>

        {/* Current directory path */}
        <div className="mb-4 text-sm text-muted-foreground overflow-hidden text-ellipsis">
          <span className="font-medium">Directory:</span> {path}
        </div>
        
        {/* Loading state */}
        {loading && (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="flex items-center space-x-4">
                <Skeleton className="h-12 w-12" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-[250px]" />
                  <Skeleton className="h-4 w-[200px]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error state */}
        {error && (
          <div className="p-4 mb-4 text-sm text-red-800 rounded-lg bg-red-50 dark:bg-gray-800 dark:text-red-400">
            <div className="flex items-center">
              <AlertCircle className="h-4 w-4 mr-2" />
              <span>Error loading projects: {error}</span>
            </div>
          </div>
        )}
        
        {/* Projects list */}
        <div className="space-y-4">
          {!loading && !error && filteredProjects.length === 0 ? (
            // Empty state
            <div className="p-6 rounded-lg bg-secondary/30 border border-primary/10 text-center">
              <div className="flex justify-center mb-2">
                <FolderOpen className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-medium">No projects found</h3>
              <p className="text-sm text-muted-foreground mt-1">
                {searchTerm ? 'Try a different search term' : 'Create a new project to get started'}
              </p>
            </div>
          ) : (
            // Projects grid
            displayedProjects.map(project => (
              <ContextMenu key={project.id}>
                <ContextMenuTrigger>
                  <div 
                    className="p-4 rounded-lg bg-secondary/30 border border-primary/10 hover:bg-secondary/50 transition-colors cursor-pointer"
                    onClick={() => window.open(project.path, '_blank')}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-medium truncate">{project.name}</h3>
                      <Badge variant="outline" className="text-xs">
                        Project
                      </Badge>
                    </div>
                    
                    <div className="text-sm text-muted-foreground mb-3 truncate">
                      {project.path}
                    </div>
                    
                    <div className="flex items-center text-xs text-muted-foreground">
                      <Clock className="h-3 w-3 mr-1" />
                      <span>Last modified: {project.lastModified}</span>
                    </div>
                  </div>
                </ContextMenuTrigger>
                <ContextMenuContent>
                  <ContextMenuItem onClick={() => window.open(project.path, '_blank')}>
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Open Project
                  </ContextMenuItem>
                  <ContextMenuItem onClick={() => {
                    setSelectedProject(project);
                    setRepoName(project.name.replace(/\s+/g, '-').toLowerCase());
                    setShowGitHubDialog(true);
                  }}>
                    <Github className="h-4 w-4 mr-2" />
                    Push to GitHub
                  </ContextMenuItem>
                </ContextMenuContent>
              </ContextMenu>
            ))
          )}
          
          {/* See more/less button for local pagination */}
          {!loading && !error && hasMoreProjects && (
            <Button 
              variant="ghost" 
              size="sm" 
              className="w-full mt-2 text-muted-foreground hover:text-foreground"
              onClick={() => setShowAll(!showAll)}
            >
              {showAll ? (
                <>
                  <ChevronUp className="h-4 w-4 mr-2" />
                  Show Less
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4 mr-2" />
                  See More ({filteredProjects.length - initialLimit} more)
                </>
              )}
            </Button>
          )}
          
          {/* API Pagination controls */}
          {!loading && !error && pagination && pagination.total > 0 && (
            <div className="flex items-center justify-between mt-6">
              <div className="text-sm text-muted-foreground">
                Showing {(pagination.page - 1) * pagination.limit + 1}-
                {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
              </div>
              <div className="flex items-center space-x-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={prevPage}
                  disabled={pagination.page === 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                
                {pagination.totalPages <= 5 ? (
                  // Show all pages if 5 or fewer
                  Array.from({ length: pagination.totalPages }).map((_, i) => (
                    <Button
                      key={i}
                      variant={pagination.page === i + 1 ? "default" : "outline"}
                      size="sm"
                      onClick={() => goToPage(i + 1)}
                      className="w-8 h-8 p-0"
                    >
                      {i + 1}
                    </Button>
                  ))
                ) : (
                  // Show limited pages with ellipsis for many pages
                  <>
                    <Button
                      variant={pagination.page === 1 ? "default" : "outline"}
                      size="sm"
                      onClick={() => goToPage(1)}
                      className="w-8 h-8 p-0"
                    >
                      1
                    </Button>
                    
                    {pagination.page > 3 && <span className="mx-1">...</span>}
                    
                    {pagination.page > 2 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => goToPage(pagination.page - 1)}
                        className="w-8 h-8 p-0"
                      >
                        {pagination.page - 1}
                      </Button>
                    )}
                    
                    {pagination.page !== 1 && pagination.page !== pagination.totalPages && (
                      <Button
                        variant="default"
                        size="sm"
                        className="w-8 h-8 p-0"
                      >
                        {pagination.page}
                      </Button>
                    )}
                    
                    {pagination.page < pagination.totalPages - 1 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => goToPage(pagination.page + 1)}
                        className="w-8 h-8 p-0"
                      >
                        {pagination.page + 1}
                      </Button>
                    )}
                    
                    {pagination.page < pagination.totalPages - 2 && <span className="mx-1">...</span>}
                    
                    <Button
                      variant={pagination.page === pagination.totalPages ? "default" : "outline"}
                      size="sm"
                      onClick={() => goToPage(pagination.totalPages)}
                      className="w-8 h-8 p-0"
                    >
                      {pagination.totalPages}
                    </Button>
                  </>
                )}
                
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={nextPage}
                  disabled={pagination.page === pagination.totalPages}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* GitHub Repository Creation Dialog */}
      <Dialog open={showGitHubDialog} onOpenChange={setShowGitHubDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Push Project to GitHub</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <label htmlFor="repoName" className="text-right">
                Repository Name
              </label>
              <Input
                id="repoName"
                value={repoName}
                onChange={(e) => setRepoName(e.target.value)}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <label htmlFor="githubToken" className="text-right">
                GitHub Token
              </label>
              <div className="col-span-3 space-y-2">
                {githubToken ? (
                  <div className="flex flex-col gap-2">
                    <div className="text-sm text-green-600 flex items-center gap-1 border border-green-200 bg-green-50 rounded-md p-2">
                      <span>✓ GitHub token loaded from settings</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Your GitHub token is securely stored. You can manage it in the Settings page.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <div className="text-sm text-amber-600 flex items-center gap-1 border border-amber-200 bg-amber-50 rounded-md p-2">
                      <span>No GitHub token found</span>
                    </div>
                    <Link href="/settings">
                      <Button variant="outline" size="sm" className="flex items-center gap-1">
                        <Github className="h-4 w-4" />
                        Set up GitHub token in Settings
                      </Button>
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowGitHubDialog(false)}>
              Cancel
            </Button>
            <Button 
              onClick={async () => {
                if (!selectedProject) return;
                
                if (!githubToken) {
                  toast({
                    title: "Missing GitHub Token",
                    description: "Please set up your GitHub token in Settings first",
                    variant: "destructive"
                  });
                  setShowGitHubDialog(false);
                  return;
                }
                
                if (!repoName) {
                  toast({
                    title: "Missing Repository Name",
                    description: "Please enter a name for your GitHub repository",
                    variant: "destructive"
                  });
                  return;
                }
                
                try {
                  // Need to pass the selected project path to the function
                  if (!selectedProject?.path) {
                    throw new Error('Project path is missing');
                  }
                  
                  // Call the createAndPushToGitHub function with the correct parameters
                  await createAndPushToGitHub({
                    directoryPath: selectedProject.path,
                    repoName: repoName,
                    accessToken: githubToken,
                    isPrivate: true
                  });
                  
                  toast({
                    title: "Success",
                    description: `Project pushed to GitHub as ${repoName}`,
                  });
                  
                  setShowGitHubDialog(false);
                } catch (error) {
                  toast({
                    title: "Error",
                    description: error instanceof Error ? error.message : 'Failed to push to GitHub',
                    variant: "destructive"
                  });
                }
              }}
            >
              Create & Push
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ProjectsSection;