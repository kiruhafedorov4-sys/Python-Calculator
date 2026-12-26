import tkinter as tk
from decimal import Decimal, DecimalException


def calculate(left, operator, right):
    if operator == '+':
        return left + right
    if operator == '-':
        return left - right
    if operator == '×':
        return left * right
    if operator == '÷':
        return left / right
    return right


def format_number(value):
    if not value.is_finite():
        raise ValueError('Non-finite result')
    if value.adjusted() > 15 or value.adjusted() < -10:
        return f'{value:.8E}'
    return format(value, 'f').rstrip('0').rstrip('.') if value.as_tuple().exponent < 0 else str(value)


class Calculator:
    def __init__(self, root):
        self.root = root
        root.title('Калькулятор')
        root.minsize(320, 420)
        root.configure(bg='#202124')
        self.display = tk.StringVar(value='0')
        self.history = tk.StringVar()
        self.left = None
        self.operator = None
        self.fresh = True
        self.last = None
        tk.Label(root, textvariable=self.history, bg='#202124', fg='#aab0b8', anchor='e', font=('Segoe UI', 12)).grid(row=0, column=0, columnspan=4, sticky='ew', padx=14, pady=(12, 0))
        tk.Label(root, textvariable=self.display, bg='#202124', fg='white', anchor='e', font=('Segoe UI', 30)).grid(row=1, column=0, columnspan=4, sticky='ew', padx=14, pady=(0, 12))
        keys = [('C', '±', '%', '÷'), ('7', '8', '9', '×'), ('4', '5', '6', '-'), ('1', '2', '3', '+'), ('⌫', '0', '.', '=')]
        for row, labels in enumerate(keys, 2):
            root.rowconfigure(row, weight=1)
            for col, key in enumerate(labels):
                color = '#f59e0b' if key in '+-×÷=' else '#45474b' if key in ('C', '±', '%', '⌫') else '#303238'
                tk.Button(root, text=key, command=lambda k=key: self.press(k), bg=color, fg='white', activebackground='#62656b', activeforeground='white', font=('Segoe UI', 19), relief='flat', bd=0, cursor='hand2').grid(row=row, column=col, sticky='nsew', padx=3, pady=3)
        for col in range(4):
            root.columnconfigure(col, weight=1)
        root.bind('<Key>', self.keypress)

    def clear(self):
        self.display.set('0')
        self.history.set('')
        self.left = self.operator = self.last = None
        self.fresh = True

    def press(self, key):
        if self.display.get() == 'Ошибка':
            self.clear()
        try:
            if key == 'C':
                self.clear()
            elif key in '0123456789' or key == '.':
                s = '0' if self.fresh else self.display.get()
                if key == '.':
                    if '.' not in s:
                        s += '.'
                else:
                    s = key if s == '0' else s + key
                if len(s) <= 24:
                    self.display.set(s)
                self.fresh = False
                self.last = None
            elif key == '⌫':
                if not self.fresh:
                    self.display.set(self.display.get()[:-1] or '0')
                    if self.display.get() == '-':
                        self.display.set('0')
            elif key in ('±', '%'):
                value = Decimal(self.display.get())
                self.display.set(format_number(-value if key == '±' else value / 100))
                self.fresh = False
            elif key in ('+', '-', '×', '÷'):
                value = Decimal(self.display.get())
                if self.operator and not self.fresh:
                    value = calculate(self.left, self.operator, value)
                    self.display.set(format_number(value))
                self.left, self.operator = value, key
                self.history.set(f'{format_number(value)} {key}')
                self.fresh = True
                self.last = None
            elif key == '=':
                if self.operator:
                    op, right = self.operator, Decimal(self.display.get())
                    left = self.left
                elif self.last:
                    op, right = self.last
                    left = Decimal(self.display.get())
                else:
                    return
                result = calculate(left, op, right)
                self.history.set(f'{format_number(left)} {op} {format_number(right)} =')
                self.display.set(format_number(result))
                self.last = (op, right)
                self.left = self.operator = None
                self.fresh = True
        except (DecimalException, ValueError, OverflowError):
            self.clear()
            self.display.set('Ошибка')

    def keypress(self, event):
        mapping = {'*': '×', '/': '÷', 'Return': '=', 'KP_Enter': '=', 'Escape': 'C', 'BackSpace': '⌫', 'Delete': 'C', ',': '.'}
        key = mapping.get(event.keysym, event.char)
        if key and key in '0123456789.+-×÷=%' or key in ('C', '⌫'):
            self.press(key)
            return 'break'


if __name__ == '__main__':
    from server import main
    main()
