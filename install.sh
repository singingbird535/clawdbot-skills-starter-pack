#!/bin/bash

echo "🚀 Clawdbot Skills Starter Pack Installer"
echo ""

# 워크스페이스 확인
if [ ! -f "SOUL.md" ] && [ ! -f "AGENTS.md" ]; then
    echo "❌ Error: Not in a Clawdbot workspace"
    echo "Please run this script from your Clawdbot workspace directory"
    exit 1
fi

echo "✓ Clawdbot workspace detected"
echo ""

# skills 폴더 생성
mkdir -p skills
echo "✓ Created skills directory"

# 스킬 복사
SKILLS_DIR="$(dirname "$0")"

for skill in daily-report smart-todo memory-manager; do
    if [ -d "$SKILLS_DIR/$skill" ]; then
        echo "Installing $skill..."
        cp -r "$SKILLS_DIR/$skill" skills/
        echo "  ✓ $skill installed"
    fi
done

echo ""
echo "🎉 Installation complete!"
echo ""
echo "Next steps:"
echo "1. Read skills/daily-report/SKILL.md to get started"
echo "2. Set up your first cron job:"
echo "   clawdbot cron add --schedule '0 9 * * *' --text 'daily-report'"
echo ""
echo "3. Try it: ask your agent 'daily-report 보여줘'"
echo ""
echo "Need help? Check INSTALL.md or contact support."
