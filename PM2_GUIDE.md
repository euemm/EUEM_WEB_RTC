# PM2 Deployment Guide

This guide explains how to use PM2 to run your Next.js application in production.

## Prerequisites

PM2 is already installed. If you need to install it globally:
```bash
npm install -g pm2
```

## Quick Start

### 1. Start the Application
```bash
npm run pm2:start
```
This will:
- Build the production version (`npm run build`)
- Start the app with PM2 using the ecosystem config
- Run on port 3000 by default

### 2. View Application Status
```bash
pm2 status
# or
pm2 list
```

### 3. View Logs
```bash
npm run pm2:logs
# or
pm2 logs euem-webrtc
```

### 4. Monitor Application
```bash
npm run pm2:monit
# or
pm2 monit
```

## Available Commands

### Start/Stop
```bash
npm run pm2:start    # Build and start the app
npm run pm2:stop     # Stop the app
npm run pm2:restart  # Restart the app (with downtime)
npm run pm2:reload   # Reload the app (zero downtime)
npm run pm2:delete   # Stop and remove from PM2
```

### Monitoring
```bash
npm run pm2:logs     # View real-time logs
npm run pm2:monit    # Interactive monitoring dashboard
```

### Direct PM2 Commands
```bash
pm2 status                    # Show all apps
pm2 logs euem-webrtc         # View logs
pm2 logs euem-webrtc --lines 100  # Last 100 lines
pm2 flush euem-webrtc        # Clear logs
pm2 describe euem-webrtc     # Detailed app info
pm2 restart euem-webrtc      # Restart app
pm2 stop euem-webrtc         # Stop app
pm2 delete euem-webrtc       # Remove app
```

## Configuration

The PM2 configuration is in `ecosystem.config.js`:

```javascript
{
  name: 'euem-webrtc',           // App name
  instances: 1,                   // Number of instances
  exec_mode: 'cluster',          // Cluster mode for load balancing
  max_memory_restart: '1G',      // Auto-restart if memory exceeds 1GB
  autorestart: true,             // Auto-restart on crash
  watch: false,                  // Don't watch file changes in production
  env: {
    NODE_ENV: 'production',
    PORT: 3000,
  }
}
```

### Changing the Port

Edit `ecosystem.config.js`:
```javascript
env: {
  NODE_ENV: 'production',
  PORT: 3001,  // Change this
}
```

Then restart:
```bash
npm run pm2:restart
```

### Running Multiple Instances

For load balancing, edit `ecosystem.config.js`:
```javascript
instances: 'max',  // Use all CPU cores
// or
instances: 2,      // Run 2 instances
```

## Auto-start on System Boot

### Save PM2 Process List
```bash
pm2 save
```

### Generate Startup Script
```bash
pm2 startup
```

This will output a command to run with sudo. Execute that command, then:
```bash
pm2 save
```

Now your app will auto-start when the system reboots.

## Logs

Logs are stored in `./logs/`:
- `pm2-error.log` - Error logs
- `pm2-out.log` - Standard output logs
- `pm2-combined.log` - Combined logs

View logs in real-time:
```bash
tail -f logs/pm2-combined.log
```

## Environment Variables

### Development vs Production

PM2 uses the `env_production` configuration by default when started with `--env production`.

To use different environment variables:

1. Create `.env.production` file
2. Load it in ecosystem.config.js:

```javascript
env_production: {
  NODE_ENV: 'production',
  PORT: 3000,
  NEXT_PUBLIC_SIGNALING_SERVER_URL: 'wss://your-server.com',
  // Add other env vars
}
```

## Troubleshooting

### App won't start
```bash
# Check logs
pm2 logs euem-webrtc --err

# Check if port is already in use
lsof -i :3000

# Try deleting and restarting
npm run pm2:delete
npm run pm2:start
```

### High memory usage
```bash
# Check memory
pm2 monit

# The app will auto-restart if memory exceeds 1GB (configured)
```

### View detailed info
```bash
pm2 describe euem-webrtc
```

## Production Deployment Checklist

- [ ] Build succeeds: `npm run build`
- [ ] Environment variables configured in `ecosystem.config.js`
- [ ] Logs directory exists: `mkdir -p logs`
- [ ] Port is available and accessible
- [ ] PM2 startup script configured (for auto-start on boot)
- [ ] Process list saved: `pm2 save`
- [ ] Monitoring set up (optional)

## Advanced Features

### Process Management
```bash
# Restart with new code (zero downtime)
pm2 reload euem-webrtc

# Scale instances
pm2 scale euem-webrtc 4

# Reset restart count
pm2 reset euem-webrtc
```

### Monitoring (Optional)
PM2 Plus provides advanced monitoring features:
```bash
pm2 link [secret] [public]  # Link to PM2 Plus dashboard
```

## Comparison: npm start vs PM2

**npm start:**
- Simple, single process
- No auto-restart on crash
- No log management
- No monitoring
- Stops when terminal closes

**PM2:**
- Process manager with auto-restart
- Cluster mode for load balancing
- Built-in log management
- Monitoring dashboard
- Runs as daemon (background)
- Auto-start on system boot
- Zero-downtime reloads

## Next Steps

1. Start your app: `npm run pm2:start`
2. Check status: `pm2 status`
3. View logs: `npm run pm2:logs`
4. Set up auto-start: `pm2 startup && pm2 save`

For more info: https://pm2.keymetrics.io/docs/usage/quick-start/

