import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { scanProjectFolders } from "./projects";
import { getGitRepoInfo, createAndPushToGitHub, pushToExistingRepo } from "./git";
import os from "os";
import path from "path";
import fs from "fs";

// Store previous CPU measurements for calculating usage over time
let prevCpuInfo: os.CpuInfo[] | null = null;
let prevTotalUser = 0;
let prevTotalSys = 0;
let prevTotalIdle = 0;
let prevTotalNice = 0;
let prevTotalIrq = 0;
let prevTotalTick = 0;

export async function registerRoutes(app: Express): Promise<Server> {
  // put application routes here
  // prefix all routes with /api

  // use storage to perform CRUD operations on the storage interface
  // e.g. storage.insertUser(user) or storage.getUserByUsername(username)

  // API endpoint to get system metrics (CPU and RAM usage)
  app.get('/api/system-metrics', (req, res) => {
    try {
      // Get total memory and free memory
      const totalMem = os.totalmem();
      const freeMem = os.freemem();
      const usedMem = totalMem - freeMem;
      const memPercentage = Math.round((usedMem / totalMem) * 100);
      
      // Get CPU information
      const cpuCount = os.cpus().length;
      const cpuInfo = os.cpus();
      
      // Calculate CPU usage by comparing current with previous measurements
      let totalIdle = 0;
      let totalTick = 0;
      let totalUser = 0;
      let totalSys = 0;
      let totalNice = 0;
      let totalIrq = 0;
      
      // Sum up all CPU core times
      for(let i = 0; i < cpuInfo.length; i++) {
        const cpu = cpuInfo[i];
        for(const type in cpu.times) {
          totalTick += cpu.times[type];
        }
        totalIdle += cpu.times.idle;
        totalUser += cpu.times.user;
        totalSys += cpu.times.sys;
        totalNice += cpu.times.nice;
        totalIrq += cpu.times.irq;
      }
      
      // Calculate CPU usage based on differences since last check
      let cpuPercentage = 0;
      
      if (prevCpuInfo) {
        // Calculate deltas between current and previous measurements
        const idleDelta = totalIdle - prevTotalIdle;
        const totalDelta = totalTick - prevTotalTick;
        
        // Calculate CPU usage percentage if we have valid measurements
        if (totalDelta > 0) {
          cpuPercentage = Math.round(100 - (idleDelta / totalDelta * 100));
          // Ensure percentage is between 0 and 100
          cpuPercentage = Math.max(0, Math.min(cpuPercentage, 100));
        }
      }
      
      // Store current measurements for next time
      prevCpuInfo = cpuInfo;
      prevTotalIdle = totalIdle;
      prevTotalTick = totalTick;
      prevTotalUser = totalUser;
      prevTotalSys = totalSys;
      prevTotalNice = totalNice;
      prevTotalIrq = totalIrq;
      
      res.json({
        cpu: {
          percentage: Math.min(cpuPercentage, 100), // Cap at 100%
          cores: cpuCount,
          model: os.cpus()[0].model
        },
        memory: {
          percentage: memPercentage,
          total: totalMem,
          used: usedMem,
          free: freeMem
        },
        uptime: os.uptime()
      });
    } catch (error) {
      console.error('Error getting system metrics:', error);
      res.status(500).json({ error: 'Failed to get system metrics' });
    }
  });

  // API endpoint to get projects from a directory
  app.get('/api/projects', async (req, res) => {
    try {
      // Use OneDrive Documents path as default or fallback to regular Documents
      const oneDrivePath = path.join(os.homedir(), 'OneDrive', 'Documents');
      const regularPath = path.join(os.homedir(), 'Documents');
      
      // Check if OneDrive path exists, otherwise use regular Documents
      let defaultPath = regularPath;
      try {
        const oneDriveStats = await fs.promises.stat(oneDrivePath);
        if (oneDriveStats.isDirectory()) {
          defaultPath = oneDrivePath;
        }
      } catch (err) {
        // OneDrive path doesn't exist, use regular Documents
      }
      
      const directoryPath = req.query.path as string || defaultPath;
      
      // Validate the directory path
      try {
        const stats = await fs.promises.stat(directoryPath);
        if (!stats.isDirectory()) {
          return res.status(400).json({ error: 'The provided path is not a directory' });
        }
      } catch (err) {
        return res.status(400).json({ error: 'Invalid directory path' });
      }
      
      // Get pagination parameters
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      
      const projects = await scanProjectFolders(directoryPath);
      
      // Ensure proper JSON serialization by converting Date objects to strings
      const serializedProjects = projects.map(project => ({
        ...project,
        lastModified: project.lastModified.toISOString()
      }));
      
      // Apply pagination
      const startIndex = (page - 1) * limit;
      const endIndex = page * limit;
      const paginatedProjects = serializedProjects.slice(startIndex, endIndex);
      
      return res.json({
        projects: paginatedProjects,
        path: directoryPath,
        pagination: {
          total: serializedProjects.length,
          page,
          limit,
          totalPages: Math.ceil(serializedProjects.length / limit)
        }
      });
    } catch (error) {
      console.error('Error getting projects:', error);
      return res.status(500).json({ error: 'Failed to get projects' });
    }
  });

  // API endpoint to get Git repository information
  app.get('/api/git-info', async (req, res) => {
    try {
      const directoryPath = req.query.path as string;
      
      if (!directoryPath) {
        return res.status(400).json({ error: 'Directory path is required' });
      }
      
      // Validate the directory path
      try {
        const stats = await fs.promises.stat(directoryPath);
        if (!stats.isDirectory()) {
          return res.status(400).json({ error: 'The provided path is not a directory' });
        }
      } catch (err) {
        return res.status(400).json({ error: 'Invalid directory path' });
      }
      
      const gitInfo = await getGitRepoInfo(directoryPath);
      return res.json(gitInfo);
    } catch (error) {
      console.error('Error getting Git repository information:', error);
      return res.status(500).json({ error: 'Failed to get Git repository information' });
    }
  });
  
  // API endpoint to create a new GitHub repository and push code
  app.post('/api/github/create-and-push', async (req, res) => {
    try {
      const { directoryPath, repoName, accessToken, isPrivate = true } = req.body;
      
      if (!directoryPath || !accessToken) {
        return res.status(400).json({ error: 'Directory path and access token are required' });
      }
      
      // Validate the directory path
      try {
        const stats = await fs.promises.stat(directoryPath);
        if (!stats.isDirectory()) {
          return res.status(400).json({ error: 'The provided path is not a directory' });
        }
      } catch (err) {
        return res.status(400).json({ error: 'Invalid directory path' });
      }
      
      // Validate GitHub token format
      if (accessToken.length < 30) {
        return res.status(400).json({ error: 'The provided GitHub token appears to be invalid. Please check your token and try again.' });
      }
      
      // If repoName is not provided, use the folder name
      let finalRepoName = repoName;
      if (!finalRepoName) {
        // Extract the folder name from the directory path
        finalRepoName = path.basename(directoryPath);
        console.log(`Repository name not provided. Using folder name: ${finalRepoName}`);
      }
      
      // Validate repository name
      if (!/^[a-zA-Z0-9._-]+$/.test(finalRepoName)) {
        return res.status(400).json({ error: 'Repository name contains invalid characters. Use only letters, numbers, hyphens, underscores, and periods.' });
      }
      
      console.log(`Creating and pushing to GitHub repository: ${finalRepoName} from ${directoryPath}`);
      const result = await createAndPushToGitHub(directoryPath, finalRepoName, accessToken, isPrivate);
      
      if (result.success) {
        return res.json(result);
      } else {
        return res.status(400).json({ error: result.message });
      }
    } catch (error) {
      console.error('Error creating and pushing to GitHub:', error);
      return res.status(500).json({ error: 'Failed to create and push to GitHub: ' + (error.message || 'Unknown error') });
    }
  });
  
  // API endpoint to create a GitHub repository using folder name and push code
  app.post('/api/github/create-from-folder', async (req, res) => {
    try {
      const { directoryPath, accessToken, isPrivate = true } = req.body;
      
      if (!directoryPath || !accessToken) {
        return res.status(400).json({ error: 'Directory path and access token are required' });
      }
      
      // Validate the directory path
      try {
        const stats = await fs.promises.stat(directoryPath);
        if (!stats.isDirectory()) {
          return res.status(400).json({ error: 'The provided path is not a directory' });
        }
      } catch (err) {
        return res.status(400).json({ error: 'Invalid directory path' });
      }
      
      // Validate GitHub token format
      if (accessToken.length < 30) {
        return res.status(400).json({ error: 'The provided GitHub token appears to be invalid. Please check your token and try again.' });
      }
      
      // Extract the folder name from the directory path
      const repoName = path.basename(directoryPath);
      console.log(`Using folder name as repository name: ${repoName}`);
      
      // Validate repository name
      if (!/^[a-zA-Z0-9._-]+$/.test(repoName)) {
        return res.status(400).json({ error: 'Folder name contains invalid characters for a GitHub repository. Use only letters, numbers, hyphens, underscores, and periods.' });
      }
      
      console.log(`Creating and pushing to GitHub repository: ${repoName} from ${directoryPath}`);
      const result = await createAndPushToGitHub(directoryPath, repoName, accessToken, isPrivate);
      
      if (result.success) {
        return res.json(result);
      } else {
        return res.status(400).json({ error: result.message });
      }
    } catch (error) {
      console.error('Error creating and pushing to GitHub:', error);
      return res.status(500).json({ error: 'Failed to create and push to GitHub: ' + (error.message || 'Unknown error') });
    }
  });
  
  // API endpoint to push code to an existing GitHub repository
  app.post('/api/github/push', async (req, res) => {
    try {
      const { directoryPath, remoteUrl, accessToken } = req.body;
      
      if (!directoryPath || !remoteUrl || !accessToken) {
        return res.status(400).json({ error: 'Directory path, remote URL, and access token are required' });
      }
      
      // Validate the directory path
      try {
        const stats = await fs.promises.stat(directoryPath);
        if (!stats.isDirectory()) {
          return res.status(400).json({ error: 'The provided path is not a directory' });
        }
      } catch (err) {
        return res.status(400).json({ error: 'Invalid directory path' });
      }
      
      // Validate GitHub token format
      if (accessToken.length < 30) {
        return res.status(400).json({ error: 'The provided GitHub token appears to be invalid. Please check your token and try again.' });
      }
      
      // Validate remote URL format
      if (!remoteUrl.includes('github.com') || !remoteUrl.endsWith('.git')) {
        return res.status(400).json({ error: 'The provided URL does not appear to be a valid GitHub repository URL. It should be in the format: https://github.com/username/repository.git' });
      }
      
      console.log(`Pushing to existing GitHub repository: ${remoteUrl} from ${directoryPath}`);
      const result = await pushToExistingRepo(directoryPath, remoteUrl, accessToken);
      
      if (result.success) {
        return res.json(result);
      } else {
        return res.status(400).json({ error: result.message });
      }
    } catch (error) {
      console.error('Error pushing to existing repository:', error);
      return res.status(500).json({ error: 'Failed to push to existing repository: ' + (error.message || 'Unknown error') });
    }
  });
  
  // API endpoint to browse directories
  app.get('/api/directory', async (req, res) => {
    try {
      // Default to user's home directory if no path is provided
      let directoryPath = req.query.path as string || os.homedir();
      
      // Ensure the path exists and is a directory
      try {
        const stats = await fs.promises.stat(directoryPath);
        if (!stats.isDirectory()) {
          directoryPath = path.dirname(directoryPath);
        }
      } catch (err) {
        // If path doesn't exist, default to home directory
        directoryPath = os.homedir();
      }
      
      // Read directory contents
      const items = await fs.promises.readdir(directoryPath);
      
      // Get details for each item
      const itemDetails = await Promise.all(
        items.map(async (item) => {
          const itemPath = path.join(directoryPath, item);
          try {
            const stats = await fs.promises.stat(itemPath);
            return {
              name: item,
              path: itemPath,
              isDirectory: stats.isDirectory()
            };
          } catch (err) {
            // Skip items that can't be accessed
            return null;
          }
        })
      );
      
      // Filter out null items and sort directories first, then by name
      const validItems = itemDetails
        .filter(item => item !== null)
        .sort((a, b) => {
          if (a!.isDirectory && !b!.isDirectory) return -1;
          if (!a!.isDirectory && b!.isDirectory) return 1;
          return a!.name.localeCompare(b!.name);
        });
      
      res.json({
        path: directoryPath,
        items: validItems
      });
    } catch (error) {
      console.error('Error browsing directory:', error);
      res.status(500).json({ error: 'Failed to browse directory' });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
