import { useState, useEffect } from 'react';
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { Github, Key, ArrowLeft } from "lucide-react";
import { Link } from "wouter";

const SettingsPage = () => {
  const { toast } = useToast();
  const [githubToken, setGithubToken] = useState('');
  const [savedToken, setSavedToken] = useState('');
  
  // Load saved token from localStorage if available
  useEffect(() => {
    const token = localStorage.getItem('github_access_token');
    if (token) {
      setSavedToken(token);
      setGithubToken(token);
    }
  }, []);
  
  // Handle token update
  const handleTokenUpdate = () => {
    if (githubToken) {
      localStorage.setItem('github_access_token', githubToken);
      setSavedToken(githubToken);
      toast({
        title: 'Token Updated',
        description: 'Your GitHub access token has been saved.',
      });
    } else {
      toast({
        title: 'Error',
        description: 'Please enter a valid GitHub access token.',
        variant: 'destructive'
      });
    }
  };
  
  // Handle token removal
  const handleTokenRemoval = () => {
    localStorage.removeItem('github_access_token');
    setSavedToken('');
    setGithubToken('');
    toast({
      title: 'Token Removed',
      description: 'Your GitHub access token has been removed.',
    });
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Settings</h1>
          <p className="text-muted-foreground">Manage your application settings</p>
        </div>
        <Link href="/">
          <Button variant="outline" className="flex items-center gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Workspace
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* GitHub Settings */}
        <Card className="p-6 bg-card border-primary/20">
          <div className="flex items-center gap-2 mb-6">
            <Github className="h-5 w-5 text-cyber-blue" />
            <h2 className="text-xl font-semibold">GitHub Integration</h2>
          </div>
          
          <div className="space-y-4">
            <div className="grid gap-2">
              <label htmlFor="github-token" className="text-sm font-medium">Personal Access Token</label>
              <Input
                id="github-token"
                type="password"
                value={githubToken}
                onChange={(e) => setGithubToken(e.target.value)}
                placeholder="ghp_xxxxxxxxxxxx"
              />
              {savedToken && (
                <div className="text-xs text-green-600 flex items-center gap-1 mt-1">
                  <span>✓ Token saved</span>
                </div>
              )}
              <p className="text-xs text-muted-foreground mt-1">
                Create a token with <strong>'repo' AND 'workflow' scopes</strong> at{' '}
                <a 
                  href="https://github.com/settings/tokens/new?scopes=repo,workflow" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-cyber-blue hover:underline"
                >
                  GitHub Settings
                </a>
              </p>
            </div>
            
            <div className="flex gap-2 mt-4">
              <Button 
                variant="destructive" 
                onClick={handleTokenRemoval} 
                disabled={!savedToken}
                className="flex items-center gap-1"
              >
                <Key className="h-4 w-4" />
                Remove Token
              </Button>
              <Button 
                onClick={handleTokenUpdate} 
                disabled={!githubToken}
                className="flex items-center gap-1"
              >
                <Key className="h-4 w-4" />
                Save Token
              </Button>
            </div>
          </div>
        </Card>
        
        {/* Additional settings cards can be added here */}
      </div>
    </div>
  );
};

export default SettingsPage;