import sys, os, subprocess

# Set UTF-8 encoding for Python IO
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8')
os.environ['PYTHONIOENCODING'] = 'utf-8'

# Switch Windows console to UTF-8 mode (code page 65001 = UTF-8)
# This must be done BEFORE the az acr build subprocess starts,
# because az CLI uses its own Python and colorama instance.
subprocess.call('chcp 65001', shell=True)

sys.exit(subprocess.call(
    ['az', 'acr', 'build', '--registry', 'nextroofstagings1acr',
     '--image', 'nextroof-frontend:qa-fixes-v4',
     '--build-arg', 'NEXT_PUBLIC_API_URL=https://api.nextroof.co.uk/api/v1',
     '--build-arg', 'NEXT_PUBLIC_APP_URL=https://nextroof.co.uk',
     '--build-arg', 'NEXT_PUBLIC_ENVIRONMENT=production',
     '.'],
    cwd=r'C:\Users\USER\Downloads\nextroof-v24-final (1)\nextroof\frontend'
))
