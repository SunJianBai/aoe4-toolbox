"""Route recovered JSX input creation through a lazy, ref-safe shared factory."""
import re

INPUT_CALL = re.compile(r'\b([A-Za-z_$][\w$]*)\.(jsx|jsxs)\(\s*"input"\s*,')

def patch_inputs(source):
    patched,count=INPUT_CALL.subn(lambda m:f'{m[1]}.{m[2]}(BoxFormInput(),',source)
    if count:
        patched='import{getFormInput as BoxFormInput}from"./form-controls.js";\n'+patched
    return patched
