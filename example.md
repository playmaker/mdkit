# mdkit 示例文档

## 特性演示

### 数学公式

行内公式：质能方程 $E = mc^2$，以及 $e^{i\pi} + 1 = 0$。

块级公式：

$$
\int_{-\infty}^{\infty} e^{-x^2} dx = \sqrt{\pi}
$$

### Mermaid 图表

```mermaid
graph TD
    A[Markdown 源文件] --> B{mdkit}
    B --> C[HTML]
    B --> D[PDF]
    B --> E[PNG]
```

```mermaid
sequenceDiagram
    用户->>CLI: mdkit doc.md -f pdf
    CLI->>Puppeteer: 渲染 HTML
    Puppeteer-->>CLI: page.pdf()
    CLI-->>用户: doc.pdf
```

### 代码高亮

```typescript
function fib(n: number): number {
  return n <= 1 ? n : fib(n - 1) + fib(n - 2);
}
```

```python
def quicksort(arr):
    if len(arr) <= 1:
        return arr
    pivot = arr[len(arr) // 2]
    return quicksort([x for x in arr if x < pivot]) \
         + [x for x in arr if x == pivot] \
         + quicksort([x for x in arr if x > pivot])
```

### 表格

| 格式 | 引擎 | 说明 |
| --- | --- | --- |
| html | markdown-it | 自包含，KaTeX/字体/图片全部内联 |
| pdf | puppeteer | 等效浏览器打印 |
| png | puppeteer | 2x 高清截图 |

### 其他

- [x] 任务列表
- [ ] 待办事项
- Emoji 😀🚀
- 脚注用法[^1]
- H~2~O 与 29^th^ 上下标

> 引用块：**mdkit** 与 Markdown Preview Enhanced 使用同一套底层组件。

[^1]: 这是一个脚注。
